import assert from 'node:assert/strict';

/** Stage 74: regressions for REV-20261230-03-F1 to F7 (picker, bean edits, chart
 * boundaries, navigation, feedback/focus and draft retention). */
export async function checkUIRemediation({sync, evaluate, waitFor, state, openBeans}) {
  const original = await state();
  const seeded = await evaluate(`const db=await getDB();
    const first=await db.addBean({name:'Remediation first',roast_date:'2025-02-03'});
    const second=await db.addBean({name:'Remediation second'});
    const values={dose_g:15,water_g:250,time_str:'02:30',temp_c:null,grind_um:null,comment:'seed',yield_g:220,tds_pct:1.3,extraction_pct:19};
    const session=await db.addBrewSession({...values,bean_id:first.id});
    const lines=crypto.randomUUID();
    const csv='id,name,roast_date,freeze_date,created_at\\n'+lines+',"Line one\\nLine two",\\\\N,\\\\N,2024-01-02T03:04:00.000123Z';
    await db.importData([{target:'beans',name:'beans.csv',data:new TextEncoder().encode(csv)}]);
    return {first,second,session,lines};`);
  const {first, second, session, lines} = seeded;
  const beanById = async id => (await state()).beans.find(bean => bean.id === id);
  const card = id => `.bean-card[data-bean-id="${id}"]`;
  const beansIdle = () => waitFor(`document.querySelector('.bean-list').getAttribute('aria-busy')==='false'`);
  const feedIdle = () => waitFor(`document.querySelector('.session-list').getAttribute('aria-busy')==='false'`);
  const formIdle = () => waitFor(`document.querySelector('.session-form').getAttribute('aria-busy')==='false'`);
  const openBrews = async () => { await sync(`document.querySelector('#tab-brew-controller').click();`); await feedIdle(); };
  const picker = () => sync(`const select=document.querySelector('#session-bean');return [select.value,select.selectedOptions[0]?.textContent];`);
  const row = `.session-list [data-session-id="${session.id}"] .session-summary`;

  // F1: an edit cancelled while its picker loads, or after it fails, never preselects a new session's bean.
  for (const outcome of ['held', 'failed']) {
    await openBrews();
    await sync(`window.__pickerReads=[];window.__prepare=window.__testConnection.prototype.prepare;
      window.__testConnection.prototype.prepare=function(sql){if(!/FROM beans ORDER BY/.test(sql))return window.__prepare.call(this,sql);
        return ${outcome === 'held'} ? new Promise(resolve=>window.__pickerReads.push(()=>resolve(window.__prepare.call(this,sql)))) : Promise.reject(new Error('Injected picker failure'));};`);
    try {
      await sync(`document.querySelector('${row}').click();`);
      await waitFor(outcome === 'held' ? 'window.__pickerReads.length' : `!document.querySelector('.bean-picker-error').hidden`);
      await sync(`document.querySelector('.cancel-session').click();`);
    } finally {
      await sync(`window.__testConnection.prototype.prepare=window.__prepare;for(const release of window.__pickerReads)release();`);
    }
    await sync(`document.querySelector('.new-session').click();`); await formIdle();
    assert.deepEqual(await picker(), ['', 'Select a bean'], `${outcome} picker: a new session starts without a bean`);
    const count = (await state()).sessions.length;
    await sync(`document.querySelector('.session-form').requestSubmit();`);
    assert.equal(await sync(`return document.querySelector('.session-form').hidden;`), false);
    assert.equal((await state()).sessions.length, count, 'an unchosen bean blocks saving');
    await sync(`document.querySelector('.cancel-session').click();`);
  }

  // F4: exact 14/18/22/26% brews are classified by their displayed value, not by float error.
  await sync(`document.querySelector('.new-session').click();`); await formIdle();
  for (const [dose, yieldG, tds, expected, plotted] of [
    ['12.8', '160', '1.44', /18\.00% extraction .* Ideal Optimum Balance/, true],
    ['13.2', '220', '1.32', /22\.00% extraction .* Ideal Optimum Balance/, true],
    ['10.1', '101', '1.4', /14\.00% extraction .* Under-Developed/, true],
    ['10.1', '202', '1.3', /26\.00% extraction .* Bitter/, true],
    ['10', '220.1', '1', /22\.01% extraction .* Weak Bitter/, true],
    ['10', '260.1', '1', /26\.01% extraction .* Outside chart range/, false],
  ]) {
    const chart = await sync(`const form=document.querySelector('.session-form');
      for(const [name,value] of ${JSON.stringify([['dose_g', dose], ['yield_g', yieldG], ['tds_pct', tds]])}){const field=form.elements.namedItem(name);field.value=value;field.dispatchEvent(new Event('input',{bubbles:true}));}
      return {summary:form.querySelector('figcaption').textContent,plotted:!form.querySelector('.brewing-chart-result').hasAttribute('hidden')};`);
    assert.match(chart.summary, expected);
    assert.equal(chart.plotted, plotted, chart.summary);
  }
  await sync(`document.querySelector('.cancel-session').click();`);

  // F6: saving an edited session returns focus to its row after the feed refreshes.
  await sync(`document.querySelector('${row}').click();`); await formIdle();
  await sync(`document.querySelector('#session-comment').value='edited';document.querySelector('.session-form').requestSubmit();`);
  await waitFor(`document.querySelector('.session-form').hidden && document.querySelector('.save-message').textContent==='Session saved.'`); await feedIdle();
  assert.equal(await sync(`return document.activeElement===document.querySelector('${row}');`), true, 'focus stays on the edited session');

  const openEdit = async id => {
    await openBeans();
    await sync(`document.querySelector('${card(id)} .bean-actions').click();document.querySelector('${card(id)} .bean-edit').click();`);
  };
  const submitEdit = async () => {
    await sync(`document.querySelector('.bean-form').requestSubmit();`);
    await waitFor(`!document.querySelector('.bean-form fieldset').disabled`); await beansIdle();
  };
  const formState = () => sync(`const form=document.querySelector('.bean-form'),error=form.querySelector('.form-error');return {hidden:form.hidden,
    failure:error.hidden?null:error.textContent,message:form.querySelector('.form-message').textContent,collection:document.querySelector('.collection-message').textContent};`);

  // F3/F6: untouched line breaks survive, and the result is announced outside the closed form.
  for (const date of [null, '2026-12-01']) {
    await openEdit(lines);
    if (date) await sync(`document.querySelector('#bean-roast-date').value='${date}';`);
    await submitEdit();
    const saved = await beanById(lines);
    assert.deepEqual([saved.name, saved.roast_date], ['Line one\nLine two', date]);
    const shown = await formState();
    assert.deepEqual([shown.hidden, shown.message, shown.collection], [true, '', 'Saved Line one\nLine two.']);
    assert.equal(await sync(`return document.querySelector('.collection-message').getClientRects().length>0;`), true, 'the saved message is visible');
  }

  // F2: archiving or unarchiving a bean under its own open edit keeps the edit saveable.
  for (const [archived, name] of [[true, 'Edited while archiving'], [false, 'Edited while unarchiving']]) {
    if (!archived) await sync(`document.querySelector('.bean-archive-toggle').click();`);
    await openEdit(second.id);
    await sync(`document.querySelector('#bean-name').value='${name}';document.querySelector('#bean-roast-date').value='2026-11-0${archived ? 1 : 2}';
      const card=document.querySelector('${card(second.id)}');card.querySelector('.bean-actions').click();card.querySelector('.bean-archive').click();`);
    await waitFor(`/^(Archived|Unarchived) /.test(document.querySelector('.collection-message').textContent)`); await beansIdle();
    await submitEdit();
    const saved = await beanById(second.id);
    assert.deepEqual([(await formState()).failure, saved.name, saved.roast_date, Boolean(saved.archived_at)], [null, name, `2026-11-0${archived ? 1 : 2}`, archived]);
    if (!archived) await sync(`document.querySelector('.bean-archive-toggle').click();`);
  }
  // A change made elsewhere is still a conflict, even if the current card is then archived.
  await openEdit(second.id);
  await sync(`document.querySelector('#bean-name').value='Stale draft';`);
  await evaluate(`const db=await getDB();const bean=(await db.getBeans()).find(item=>item.id===${JSON.stringify(second.id)});await db.updateBean(bean.id,{...bean,name:'Changed elsewhere'});`);
  await openBeans();
  await sync(`const card=document.querySelector('${card(second.id)}');card.querySelector('.bean-actions').click();card.querySelector('.bean-archive').click();`);
  await waitFor(`document.querySelector('.collection-message').textContent.startsWith('Archived Changed elsewhere')`); await beansIdle();
  await submitEdit();
  assert.match((await formState()).failure, /changed or was deleted/);
  assert.equal((await beanById(second.id)).name, 'Changed elsewhere');
  await sync(`document.querySelector('.cancel-bean').click();`);

  // F7: a draft outlives every bean being archived underneath it. F5: its link
  // opens a visible, focused form even while an archived bean is inspected.
  await openBeans();
  await sync(`document.querySelector('.bean-archive-toggle').click();document.querySelector('${card(second.id)} summary').click();`);
  assert.equal(await sync(`return document.querySelector('${card(second.id)}').classList.contains('is-expanded');`), true);
  await openBrews();
  await sync(`document.querySelector('.new-session').click();`); await formIdle();
  await sync(`document.querySelector('#session-bean').value=${JSON.stringify(first.id)};document.querySelector('#session-dose').value='18.5';document.querySelector('#session-comment').value='keep this note';`);
  const active = (await state()).beans.filter(bean => !bean.archived_at).map(bean => bean.id);
  const setArchived = (ids, value) => evaluate(`const db=await getDB();for(const id of ${JSON.stringify(ids)})await db.setBeanArchived(id,${value});`);
  const draft = () => sync(`return [document.querySelector('.session-form').hidden,document.querySelector('#session-dose').value,document.querySelector('#session-comment').value];`);
  const openManager = async () => {
    await sync(`document.querySelector('.no-beans button').click();`); await beansIdle();
    assert.deepEqual(await sync(`const form=document.querySelector('.bean-form');return [form.getClientRects().length>0,document.activeElement.id,document.querySelectorAll('.bean-card.is-expanded').length];`),
      [true, 'bean-name', 0], 'the add form is visible and focused');
  };
  await setArchived(active, true);
  try {
    // The same refresh an import runs while the editor is visible.
    await openBrews(); await formIdle();
    assert.equal(await sync(`return document.querySelector('.no-beans').hidden;`), false);
    await openManager();
  } finally { await setArchived(active, false); }
  await openBrews(); await formIdle();
  assert.deepEqual(await draft(), [false, '18.5', 'keep this note'], 'the draft is still open after visiting Bean Manager');
  await sync(`document.querySelector('#session-bean').value=${JSON.stringify(first.id)};document.querySelector('.session-form').requestSubmit();`);
  await waitFor(`document.querySelector('.session-form').hidden && document.querySelector('.save-message').textContent==='Session saved.'`); await feedIdle();
  assert.equal((await state()).sessions.filter(item => item.bean_id === first.id && item.comment === 'keep this note' && item.dose_g === 18.5).length, 1);
  // Without entries the link still leaves the editor, as before.
  await setArchived(active, true);
  try {
    await sync(`document.querySelector('.new-session').click();`); await formIdle();
    await openManager();
    assert.equal((await draft())[0], true);
  } finally { await setArchived(active, false); }

  await evaluate(`const db=await getDB();for(const id of ${JSON.stringify([first.id, second.id, lines])})await db.deleteBean(id);`);
  await sync(`document.querySelector('.bean-archive-toggle').click();document.querySelector('#add-bean-toggle').click();`);
  await openBeans();
  assert.equal(await sync(`return document.querySelector('.bean-archive-toggle').getAttribute('aria-pressed');`), 'false');
  assert.equal(await sync(`return document.querySelector('.bean-form').hidden;`), true);
  assert.deepEqual(await state(), original, 'remediation checks leave every other record exact');
  console.log('PASS UI remediation: new-session bean choice, chart boundaries, focus/feedback after edits, line-break names, archive during edit, conflicts, and draft retention with every bean archived');
}
