import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';

/** Stage 72: archive/unarchive from swipe and menu, exclusive Bean Manager views,
 * Brew Controller exclusion, phone layout and exact record preservation. */
export async function checkBeanArchiving({sync, evaluate, waitFor, api, state, openBeans}) {
  const seeded = await evaluate(`const db=await getDB();
    const bean=await db.addBean({name:'Finished bean ☕',roast_date:'2025-03-04'});
    const other=await db.addBean({name:'Still brewing'});
    const values={dose_g:15.123456789,water_g:0,time_str:'',temp_c:null,grind_um:222.222222222,
      comment:'archive fixture',yield_g:210.123456789,tds_pct:1.123456789,extraction_pct:19.123456789};
    for(const bean_id of [bean.id,bean.id,other.id])await db.addBrewSession({...values,bean_id});
    return {bean,other};`);
  const {bean, other} = seeded;
  const original = await state();
  const csv = () => evaluate(`return (await (await getDB()).exportData('csv',false)).map(file=>Array.from(file.data));`);
  const originalCSV = await csv();
  const card = id => `.bean-card[data-bean-id="${id}"]`;
  const idle = () => waitFor(`document.querySelector('.bean-list').getAttribute('aria-busy')==='false'`);
  const view = () => sync(`const toggle=document.querySelector('.bean-archive-toggle');return {
    title:document.querySelector('#bean-list-heading').textContent,toggle:toggle.textContent,pressed:toggle.getAttribute('aria-pressed'),
    ids:[...document.querySelectorAll('.bean-list .bean-card')].map(card=>card.dataset.beanId),
    empty:document.querySelector('.bean-list .empty-state h3')?.textContent ?? null,
    message:document.querySelector('.collection-message').textContent};`);
  const swipe = (id, x) => sync(`const surface=document.querySelector('${card(id)} .bean-surface');
    for(const [type,dx] of [['pointerdown',0],['pointermove',${x}],['pointerup',${x}]])
      surface.dispatchEvent(new PointerEvent(type,{pointerId:1,isPrimary:true,button:0,clientX:200+dx,clientY:102,bubbles:true}));`);
  const actions = id => sync(`const c=document.querySelector('${card(id)}');return {
    edit:c.querySelector('.bean-edit').hidden,archive:c.querySelector('.bean-archive').hidden,remove:c.querySelector('.bean-delete').hidden,
    label:c.querySelector('.bean-archive').textContent,ariaLabel:c.querySelector('.bean-archive').getAttribute('aria-label')};`);
  const press = async (id, button) => {
    await sync(`document.querySelector('${card(id)} ${button}').click();`);
    await waitFor(`!document.querySelector('${card(id)}') && document.querySelector('.bean-list').getAttribute('aria-busy')==='false'`);
  };
  const toggle = async () => { await sync(`document.querySelector('.bean-archive-toggle').click();`); await idle(); };
  const archivedIds = beans => new Set(beans.filter(item => item.archived_at).map(item => item.id));
  const active = original.beans.filter(item => !item.archived_at).length;
  const archived = original.beans.length - active;

  await openBeans(); await idle();
  let shown = await view();
  assert.deepEqual([shown.title, shown.toggle, shown.pressed], [`Your beans (${active})`, `Archived (${archived})`, 'false']);
  assert.ok(shown.ids.includes(bean.id) && shown.ids.includes(other.id));
  const neutral = await sync(`const style=getComputedStyle(document.querySelector('.bean-archive-toggle'));return [style.backgroundColor,style.color];`);
  const activeFill = await sync(`return getComputedStyle(document.querySelector('${card(bean.id)} .bean-surface')).backgroundColor;`);

  // A right swipe reveals Edit and the blue Archive action together; Delete stays on the left swipe.
  await swipe(bean.id, 100);
  assert.deepEqual(await actions(bean.id), {edit:false, archive:false, remove:true, label:'Archive', ariaLabel:`Archive ${bean.name}`});
  assert.equal(await sync(`return getComputedStyle(document.querySelector('${card(bean.id)} .bean-archive')).backgroundColor;`), 'rgb(42, 102, 204)');
  assert.equal(await sync(`return document.querySelector('${card(bean.id)}').classList.contains('edit-revealed');`), true);
  await swipe(bean.id, -100);
  await swipe(bean.id, -100);
  assert.deepEqual(await actions(bean.id), {edit:true, archive:true, remove:false, label:'Archive', ariaLabel:`Archive ${bean.name}`}, 'left swipe reveals only Delete');
  await swipe(bean.id, 100);
  await swipe(bean.id, 100);
  await press(bean.id, '.bean-archive');
  let current = await state();
  const archivedBean = current.beans.find(item => item.id === bean.id);
  assert.match(archivedBean.archived_at, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
  assert.deepEqual({...archivedBean, archived_at:null}, original.beans.find(item => item.id === bean.id), 'archiving changes only archived_at');
  assert.deepEqual(current.sessions, original.sessions, 'archiving keeps every session');
  shown = await view();
  assert.deepEqual([shown.title, shown.toggle, shown.message], [`Your beans (${active - 1})`, `Archived (${archived + 1})`,
    `Archived ${bean.name}. Open Archived to see it again.`]);
  assert.equal(shown.ids.includes(bean.id), false);
  assert.equal(await sync(`return document.activeElement?.classList.contains('bean-archive-toggle');`), true, 'focus stays in the collection');

  // Brew Controller: no feed sessions, filter option or picker choice for archived beans.
  await sync(`document.querySelector('#tab-brew-controller').click();`);
  const feedIdle = () => waitFor(`document.querySelector('.session-list').getAttribute('aria-busy')==='false' && !document.querySelector('.session-filter-bean').disabled`);
  await feedIdle();
  const hidden = archivedIds(current.beans);
  const expectedFeed = current.sessions.filter(item => !hidden.has(item.bean_id)).map(item => item.id);
  assert.deepEqual(await sync(`return {ids:[...document.querySelectorAll('.session-list .session-card')].map(c=>c.dataset.sessionId),
    count:document.querySelector('.session-count-total').textContent};`), {ids:expectedFeed, count:`(${expectedFeed.length})`});
  await sync(`document.querySelector('.session-filter-toggle').click();`); await feedIdle();
  const filterOptions = await sync(`return [...document.querySelector('.session-filter-bean').options].map(option=>option.value);`);
  assert.ok(!filterOptions.includes(bean.id) && filterOptions.includes(other.id), 'filter lists only active beans');
  await sync(`document.querySelector('.session-filter-toggle').click();`); await feedIdle();
  await sync(`document.querySelector('.new-session').click();`);
  await waitFor(`document.querySelector('.session-form').getAttribute('aria-busy')==='false'`);
  const pickerOptions = await sync(`return [...document.querySelector('#session-bean').options].map(option=>option.value);`);
  assert.ok(!pickerOptions.includes(bean.id) && pickerOptions.includes(other.id), 'new sessions use active beans');
  await sync(`document.querySelector('.cancel-session').click();`);

  // Archived view: exclusive, most recent first, subtle fill, history still available.
  await openBeans(); await idle();
  assert.equal((await view()).pressed, 'false', 'the active view is kept across tabs');
  await toggle();
  shown = await view();
  assert.deepEqual([shown.title, shown.pressed, shown.ids[0], shown.message], [`Archived beans (${archived + 1})`, 'true', bean.id, '']);
  assert.ok(shown.ids.every(id => hidden.has(id)), 'archived view lists only archived beans');
  const pressedStyle = await sync(`const style=getComputedStyle(document.querySelector('.bean-archive-toggle'));return [style.backgroundColor,style.color];`);
  assert.deepEqual(pressedStyle, ['rgb(37, 41, 57)', 'rgb(212, 166, 141)'], 'active toggle uses the Filter highlight');
  assert.notDeepEqual(pressedStyle, neutral);
  const archivedFill = await sync(`return [document.querySelector('${card(bean.id)}').classList.contains('is-archived'),getComputedStyle(document.querySelector('${card(bean.id)} .bean-surface')).backgroundColor];`);
  assert.deepEqual(archivedFill, [true, 'rgb(32, 34, 43)']);
  assert.notEqual(archivedFill[1], activeFill, 'archived fill differs from active cards');
  await sync(`document.querySelector('${card(bean.id)} summary').click();`);
  await waitFor(`document.querySelector('${card(bean.id)} .history-status')?.textContent.includes('of 2 sessions')`);
  assert.equal(await sync(`return document.querySelectorAll('${card(bean.id)} .bean-session').length;`), 2, 'archived history remains visible');
  await sync(`document.querySelector('${card(bean.id)} summary').click();`);

  // Editing an archived bean keeps it archived and in this view.
  const editName = async (current, name) => {
    await sync(`document.querySelector('${card(bean.id)} .bean-actions').click();`);
    assert.deepEqual(await actions(bean.id), {edit:false, archive:false, remove:false, label:'Unarchive', ariaLabel:`Unarchive ${current}`}, 'menu offers all three actions');
    await sync(`document.querySelector('${card(bean.id)} .bean-edit').click();document.querySelector('#bean-name').value=${JSON.stringify(name)};document.querySelector('.bean-form').requestSubmit();`);
    await waitFor(`document.querySelector('.bean-form').hidden && document.querySelector('.bean-list').getAttribute('aria-busy')==='false'`);
  };
  await editName(bean.name, 'Finished bean, edited');
  assert.deepEqual([(await view()).pressed, (await view()).ids.includes(bean.id)], ['true', true]);
  const edited = (await state()).beans.find(item => item.id === bean.id);
  assert.deepEqual([edited.name, edited.archived_at], ['Finished bean, edited', archivedBean.archived_at], 'edit keeps archived state');
  await editName('Finished bean, edited', bean.name);

  // Unarchive from the same swipe; the bean and its sessions return unchanged.
  await swipe(bean.id, 100);
  assert.deepEqual(await actions(bean.id), {edit:false, archive:false, remove:true, label:'Unarchive', ariaLabel:`Unarchive ${bean.name}`});
  await press(bean.id, '.bean-archive');
  shown = await view();
  assert.deepEqual([shown.title, shown.toggle, shown.message], [`Archived beans (${archived})`, `Archived (${archived})`, `Unarchived ${bean.name}.`]);
  if (!archived) assert.equal(shown.empty, 'No archived beans');
  assert.deepEqual(await state(), original, 'unarchive restores the exact records');
  await toggle();
  shown = await view();
  assert.deepEqual([shown.title, shown.pressed, shown.ids.includes(bean.id), shown.message], [`Your beans (${active})`, 'false', true, '']);

  // The ••• menu archives and unarchives too.
  await sync(`document.querySelector('${card(other.id)} .bean-actions').click();`);
  assert.deepEqual(await actions(other.id), {edit:false, archive:false, remove:false, label:'Archive', ariaLabel:`Archive ${other.name}`});
  await press(other.id, '.bean-archive');
  await toggle();
  assert.equal((await view()).ids[0], other.id);
  await sync(`document.querySelector('${card(other.id)} .bean-actions').click();`);
  await press(other.id, '.bean-archive');
  assert.deepEqual(await state(), original, 'menu archive and unarchive restore exact records');

  // Adding a bean from the archived view returns to the active list it joins.
  await sync(`document.querySelector('#add-bean-toggle').click();document.querySelector('#bean-name').value='Added from archive view';document.querySelector('.bean-form').requestSubmit();`);
  await waitFor(`document.querySelector('.bean-form .form-message').textContent.startsWith('Added') && document.querySelector('.bean-list').getAttribute('aria-busy')==='false'`);
  const added = (await state()).beans.find(item => item.name === 'Added from archive view');
  assert.deepEqual([(await view()).pressed, (await view()).ids.includes(added.id), added.archived_at], ['false', true, null]);
  await sync(`document.querySelector('#add-bean-toggle').click();`);
  await evaluate(`await (await getDB()).deleteBean(${JSON.stringify(added.id)});`);

  if (!process.env.TEST_FIREFOX) {
    // Phone widths: header toggle and both right-swipe actions fit without overflow.
    await openBeans(); await idle();
    await swipe(other.id, 100);
    await sync(`const frame=document.createElement('iframe');frame.id='bean-archive-viewport';
      frame.style.cssText='position:fixed;inset:0;width:320px;height:568px;border:0;z-index:1000;background:#0e1222';
      document.body.append(frame);const doc=frame.contentDocument;
      for(const style of document.querySelectorAll('style,link[rel="stylesheet"]'))doc.head.append(style.cloneNode(true));
      doc.body.append(document.querySelector('#app').cloneNode(true));`);
    try {
      await waitFor(`getComputedStyle(document.querySelector('#bean-archive-viewport').contentDocument.querySelector('.bean-list-header')).display==='flex'`);
      for (const [width, height] of [[320, 568], [393, 852]]) {
        const layout = await sync(`const frame=document.querySelector('#bean-archive-viewport');frame.style.width='${width}px';frame.style.height='${height}px';
          const doc=frame.contentDocument,c=doc.querySelector('${card(other.id)}');
          // Measure settled positions; each width restores the swiped clone below.
          c.querySelector('.bean-surface').style.transition='none';
          const rect=element=>{const r=element.getBoundingClientRect();return {left:r.left,right:r.right,width:r.width,height:r.height};};
          const fits=element=>element.scrollWidth<=element.clientWidth;
          const swiped={card:rect(c),edit:rect(c.querySelector('.bean-edit')),archive:rect(c.querySelector('.bean-archive')),
            surface:new DOMMatrixReadOnly(doc.defaultView.getComputedStyle(c.querySelector('.bean-surface')).transform).m41};
          c.classList.replace('edit-revealed','actions-revealed');c.querySelector('.bean-delete').hidden=false;
          c.querySelector('.bean-archive').textContent='Unarchive';
          const menu=['.bean-edit','.bean-archive','.bean-delete'].map(selector=>({...rect(c.querySelector(selector)),fits:fits(c.querySelector(selector))}));
          c.classList.replace('actions-revealed','edit-revealed');c.querySelector('.bean-delete').hidden=true;
          c.querySelector('.bean-archive').textContent='Archive';
          return {overflow:doc.querySelector('.app-content').scrollWidth>doc.querySelector('.app-content').clientWidth,
            header:rect(doc.querySelector('.bean-list-header')),toggle:rect(doc.querySelector('.bean-archive-toggle')),
            toggleFits:fits(doc.querySelector('.bean-archive-toggle')),swiped,menu};`);
        const detail = JSON.stringify(layout);
        assert.equal(layout.overflow, false, detail);
        assert.ok(layout.toggle.height >= 44 && layout.toggle.right <= layout.header.right + 0.5 && layout.toggleFits, detail);
        assert.equal(layout.swiped.surface, 192, detail);
        assert.ok(Math.abs(layout.swiped.edit.left - layout.swiped.card.left) < 1.5 && Math.abs(layout.swiped.archive.left - layout.swiped.edit.right) < 0.5 &&
          layout.swiped.edit.width === 96 && layout.swiped.archive.width === 96, detail);
        assert.ok(layout.menu.every(button => button.height >= 44 && button.width >= 44 && button.fits), detail);
        assert.ok(Math.abs(layout.menu[2].right - layout.swiped.card.right) < 1.5, detail);
      }
      const element = await sync(`return document.querySelector('#bean-archive-viewport');`);
      const png = await api('/element/' + element['element-6066-11e4-a52e-4f735466cecf'] + '/screenshot');
      await writeFile('.cache/bean-archive-safari.png', Buffer.from(png, 'base64'));
    } finally {
      await sync(`document.querySelector('#bean-archive-viewport')?.remove();`);
      await sync(`document.querySelector('${card(other.id)}').dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));`);
    }
  }
  assert.deepEqual(await state(), original, 'archive workflow leaves every record exact');
  assert.deepEqual(await csv(), originalCSV, 'archive workflow leaves exported CSV bytes exact');
  console.log('PASS archive/unarchive via swipe and menu, exclusive Archived view and counts, Brew Controller exclusion, archived edit/history/fill, add-from-archive, phone layout'
    + (process.env.TEST_FIREFOX ? '' : ' (320px/393px Safari geometry)') + ' and exact records');
}
