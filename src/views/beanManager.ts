import { CommittedWriteError, EditConflictError, DatabaseRuntimeError, addBean, updateBean, deleteBean, setBeanArchived, getBeans, getBrewSessions, getBeanSessionCounts } from '../db';
import { beanPhotoByteLength, compressBeanPhoto, isBeanPhoto } from '../photos';
import type { Bean, BrewSession } from '../types';
import { renderSessionMetrics } from './sessionMetrics';
import { attachSwipeRow } from './swipeRow';

const dateFormatter = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' });
const dateTimeFormatter = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });

function textElement<K extends keyof HTMLElementTagNameMap>(tag: K, text: string, className = ''): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  element.textContent = text;
  element.className = className;
  return element;
}

function renderSession(session: BrewSession): HTMLElement {
  const card = document.createElement('article');
  card.className = 'bean-session';
  card.dataset.sessionId = session.id;
  const heading = document.createElement('h4');
  const time = textElement('time', dateTimeFormatter.format(new Date(session.brewed_at)));
  time.dateTime = session.brewed_at;
  heading.append(time);
  card.append(heading, renderSessionMetrics(session));
  return card;
}

/** Edit and Archive share the right swipe; each keeps the single-action width. */
const rightActionsWidth = 192;

function renderBean(bean: Bean, sessionCount: number, onEdit: () => void, onDelete: () => Promise<void>, onArchive: () => Promise<void>): HTMLElement {
  const card = document.createElement('article');
  card.className = 'bean-card';
  card.dataset.beanId = bean.id;
  const archived = Boolean(bean.archived_at);
  card.classList.toggle('is-archived', archived);
  const surface = document.createElement('div');
  surface.className = 'bean-surface';
  const details = document.createElement('details');
  const summary = document.createElement('summary');
  summary.className = 'bean-summary';
  summary.append(textElement('h3', bean.name));
  const dates = document.createElement('dl');
  dates.className = 'bean-dates';
  const beanDates: [string, string | null][] = [['Roast date', bean.roast_date], ['Freeze date', bean.freeze_date]];
  for (const [label, date] of beanDates) {
    if (!date) continue;
    const field = document.createElement('div');
    const value = document.createElement('dd');
    const time = textElement('time', dateFormatter.format(new Date(`${date}T00:00:00`)));
    time.dateTime = date;
    value.append(time);
    field.append(textElement('dt', label), value);
    dates.append(field);
  }
  if (dates.childElementCount) summary.append(dates);
  summary.append(textElement('p', `${sessionCount} brew ${sessionCount === 1 ? 'session' : 'sessions'}`, 'session-count'));
  summary.append(textElement('span', 'Tap anywhere to close', 'bean-close-hint'));
  details.append(summary);
  const history = document.createElement('div');
  history.className = 'bean-history';
  history.tabIndex = 0;
  history.setAttribute('role', 'region');
  history.setAttribute('aria-label', `Brew sessions for ${bean.name}`);
  const beanPhoto = bean.photo_webp ?? bean.photo_jpeg;
  if (beanPhoto && isBeanPhoto(beanPhoto)) {
    const photo = document.createElement('img');
    photo.className = 'bean-photo';
    photo.src = beanPhoto;
    photo.alt = `Photo of ${bean.name}`;
    photo.loading = 'lazy';
    history.append(photo);
  }
  const rows = document.createElement('div');
  const controls = document.createElement('div');
  const previous = textElement('button', 'Previous 50', 'secondary-button');
  const next = textElement('button', 'Next 50', 'secondary-button');
  previous.type = next.type = 'button';
  const pageStatus = textElement('p', '', 'history-status');
  pageStatus.setAttribute('role', 'status');
  controls.append(previous, next);
  history.append(rows, pageStatus, controls);
  controls.hidden = true;
  let offset = 0, loaded = false, loading = false;
  async function loadPage(start: number): Promise<void> {
    if (loading) return;
    loading = true; previous.disabled = next.disabled = true;
    pageStatus.textContent = 'Loading brew history…';
    try {
      const sessions = await getBrewSessions(bean.id, { offset: start, limit: 50 });
      offset = start; loaded = true;
      rows.replaceChildren(...sessions.map(renderSession));
      if (!sessionCount) rows.append(textElement('p', 'No brew sessions yet', 'bean-empty'));
      controls.hidden = sessionCount <= 50;
      previous.disabled = offset === 0;
      next.disabled = offset + sessions.length >= sessionCount;
      pageStatus.textContent = sessionCount ? `${offset + 1}–${offset + sessions.length} of ${sessionCount} sessions` : '';
      history.scrollTop = 0;
    } catch {
      loaded = false;
      pageStatus.textContent = 'History could not be loaded. Close and reopen this bean to retry.';
    } finally { loading = false; }
  }
  previous.addEventListener('click', () => void loadPage(Math.max(0, offset - 50)));
  next.addEventListener('click', () => void loadPage(offset + 50));
  details.addEventListener('toggle', () => { if (details.open && !loaded) void loadPage(0); });
  details.append(history);
  const actions = textElement('button', '•••', 'bean-actions');
  actions.type = 'button';
  actions.setAttribute('aria-label', `Actions for ${bean.name}`);
  actions.setAttribute('aria-expanded', 'false');
  const edit = textElement('button', 'Edit', 'bean-edit');
  edit.type = 'button';
  edit.setAttribute('aria-label', `Edit ${bean.name}`);
  edit.hidden = true;
  const archiveLabel = archived ? 'Unarchive' : 'Archive';
  const archive = textElement('button', archiveLabel, 'bean-archive');
  archive.type = 'button';
  archive.setAttribute('aria-label', `${archiveLabel} ${bean.name}`);
  archive.hidden = true;
  const remove = textElement('button', 'Delete', 'bean-delete');
  remove.type = 'button';
  remove.setAttribute('aria-label', `Delete ${bean.name} and all ${sessionCount} brew sessions`);
  remove.hidden = true;
  const failure = textElement('p', '', 'form-error');
  failure.setAttribute('role', 'alert');
  failure.hidden = true;
  // A delete or archive change in progress locks every action on this card.
  let busy = false;
  let revealed: 'edit' | 'delete' | 'menu' | null = null;
  function reveal(action: typeof revealed): void {
    if (busy) return;
    revealed = action;
    card.classList.toggle('edit-revealed', action === 'edit');
    card.classList.toggle('delete-revealed', action === 'delete');
    card.classList.toggle('actions-revealed', action === 'menu');
    edit.hidden = archive.hidden = action !== 'edit' && action !== 'menu';
    remove.hidden = action !== 'delete' && action !== 'menu';
    edit.inert = archive.inert = remove.inert = false;
    actions.setAttribute('aria-expanded', String(action !== null));
  }
  function setBusy(value: boolean): void {
    busy = value;
    remove.disabled = edit.disabled = archive.disabled = actions.disabled = value;
  }
  actions.addEventListener('click', () => {
    reveal(revealed === 'menu' ? null : 'menu');
    if (!edit.hidden) edit.focus();
  });
  card.addEventListener('keydown', event => {
    if (event.key === 'Escape') { reveal(null); if (!details.open) actions.focus(); }
  });
  attachSwipeRow(surface, {
    disabled: () => busy,
    ignore: target => Boolean(target.closest('button, a, input, select, textarea')),
    position: () => revealed === 'edit' ? 1 : revealed === 'delete' ? -1 : 0,
    allowsRight: true,
    rightWidth: rightActionsWidth,
    preview: offset => {
      card.classList.remove('actions-revealed');
      edit.hidden = archive.hidden = offset <= 0; remove.hidden = offset >= 0;
      edit.inert = archive.inert = remove.inert = true;
    },
    settle: direction => {
      const action = direction === 'left' ? 'delete' : 'edit';
      reveal(direction ? (revealed !== null && revealed !== action ? null : action) : revealed);
    },
  });
  surface.addEventListener('click', event => {
    if (revealed !== null && !(event.target as Element).closest('button')) {
      event.preventDefault();
      event.stopPropagation();
      reveal(null);
    }
  }, true);
  let listScrollTop = 0;
  function setExpanded(open: boolean): void {
    const content = card.closest<HTMLElement>('.app-content');
    if (open) listScrollTop = content?.scrollTop ?? 0;
    details.open = open;
    if (open && !loaded) void loadPage(0);
    card.classList.toggle('is-expanded', open);
    if (content) content.scrollTop = open ? 0 : listScrollTop;
    if (open) history.scrollTop = 0;
    else summary.focus({ preventScroll: true });
  }
  surface.addEventListener('click', event => {
    if (event.defaultPrevented || (event.target as Element).closest('button, a, input, select, textarea')) return;
    // A scroll gesture is handled by the browser; text selection should also
    // remain possible without dismissing a long history.
    if (window.getSelection()?.toString()) return;
    event.preventDefault();
    setExpanded(!details.open);
  });
  card.addEventListener('keydown', event => {
    if (event.key === 'Escape' && details.open) {
      event.preventDefault();
      setExpanded(false);
    }
  });
  edit.addEventListener('click', () => {
    if (busy) return;
    reveal(null);
    if (details.open) setExpanded(false);
    onEdit();
  });
  archive.addEventListener('click', () => {
    if (busy) return;
    if (details.open) setExpanded(false);
    setBusy(true);
    archive.textContent = archived ? 'Unarchiving…' : 'Archiving…';
    failure.hidden = true;
    void onArchive().catch(error => {
      failure.textContent = error instanceof DatabaseRuntimeError ? error.message
        : `Could not ${archived ? 'unarchive' : 'archive'} this bean. Your data was preserved; please try again.`;
      failure.hidden = false;
    }).finally(() => {
      setBusy(false);
      archive.textContent = archiveLabel;
    });
  });
  remove.addEventListener('click', () => {
    if (busy) return;
    setBusy(true);
    remove.textContent = 'Deleting…';
    failure.hidden = true;
    void onDelete().catch(error => {
      failure.textContent = error instanceof CommittedWriteError
        ? 'Deletion was applied, but storage could not be confirmed. Export a backup from IO before closing this tab.'
        : error instanceof DatabaseRuntimeError ? error.message : 'Could not delete this bean. Your data was preserved; please try again.';
      failure.hidden = false;
    }).finally(() => {
      setBusy(false);
      remove.textContent = 'Delete';
    });
  });
  summary.append(actions);
  surface.append(details, failure);
  card.append(edit, archive, remove, surface);
  return card;
}

/** Mount once; refresh on tab entry so newly saved sessions are reflected here. */
export function createBeanManager(container: HTMLElement): { refresh: () => Promise<void>; openForm: () => void } {
  container.innerHTML = `
    <button id="add-bean-toggle" class="secondary-button add-bean-toggle" type="button" aria-expanded="false" aria-controls="add-bean-form">Add a bean <span aria-hidden="true">＋</span></button>
    <form id="add-bean-form" class="bean-form card" aria-labelledby="add-bean-toggle" hidden>
      <fieldset>
        <label for="bean-name">Name <span class="field-hint">(required)</span></label>
        <input id="bean-name" name="name" type="text" required placeholder="e.g. Ethiopia · Yirgacheffe">
        <div class="date-fields">
          <div><label for="bean-roast-date">Roast date <span class="field-hint">(optional)</span></label>
            <input id="bean-roast-date" name="roast_date" type="date"></div>
          <div><label for="bean-freeze-date">Freeze date <span class="field-hint">(optional)</span></label>
            <input id="bean-freeze-date" name="freeze_date" type="date"></div>
        </div>
        <label for="bean-photo">Photo <span class="field-hint">(optional)</span></label>
        <input id="bean-photo" type="file" accept="image/*">
        <p class="field-hint photo-hint">Camera or library · WebP up to 100 kB</p>
        <div class="bean-photo-selection">
          <img class="bean-photo photo-preview" alt="Selected bean photo" hidden>
          <button class="secondary-button remove-photo" type="button" hidden>Remove photo</button>
        </div>
        <p class="photo-status" role="status"></p>
        <div class="bean-form-actions">
          <button class="secondary-button cancel-bean" type="button" hidden>Cancel</button>
          <button class="primary-button" type="submit">Add Bean</button>
        </div>
      </fieldset>
      <p class="form-message" role="status" aria-live="polite"></p>
      <p class="form-error" role="alert" hidden></p>
    </form>
    <p class="collection-warning form-error" role="alert" hidden></p>
    <section class="bean-collection" aria-labelledby="bean-list-heading">
      <div class="bean-list-header">
        <h2 id="bean-list-heading"><span class="bean-list-title">Your beans</span> <span class="bean-count"></span></h2>
        <button class="bean-archive-toggle" type="button" aria-pressed="false" aria-controls="bean-list">Archived <span class="archived-count"></span></button>
      </div>
      <p class="collection-message form-message" role="status"></p>
      <div class="list-error" role="alert" hidden>
        <p>Your beans could not be loaded. Please try again.</p>
        <button class="secondary-button" type="button">Try again</button>
      </div>
      <p class="list-status" role="status"></p>
      <div id="bean-list" class="bean-list"></div>
    </section>`;

  const form = container.querySelector<HTMLFormElement>('form')!;
  const toggle = container.querySelector<HTMLButtonElement>('.add-bean-toggle')!;
  function setFormOpen(open: boolean): void {
    form.hidden = !open;
    toggle.setAttribute('aria-expanded', String(open));
    toggle.querySelector('span')!.textContent = open ? '−' : '＋';
    if (open) {
      const content = container.closest<HTMLElement>('.app-content');
      if (content) content.scrollTop = 0;
    }
  }
  function openForm(): void {
    if (saving) return;
    if (editing) resetEditor();
    // An inspected bean covers this panel and hides the form.
    const inspected = list.querySelector<HTMLElement>('.bean-card.is-expanded');
    if (inspected) {
      inspected.classList.remove('is-expanded');
      inspected.querySelector('details')!.open = false;
    }
    setFormOpen(true);
    name.focus({ preventScroll: true });
  }
  toggle.addEventListener('click', () => setFormOpen(form.hidden === true));
  form.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !saving) {
      if (editing) resetEditor();
      setFormOpen(false);
      toggle.focus({ preventScroll: true });
    }
  });
  const fieldset = form.querySelector('fieldset')!;
  const name = form.querySelector<HTMLInputElement>('[name="name"]')!;
  const roastDate = form.querySelector<HTMLInputElement>('[name="roast_date"]')!;
  const freezeDate = form.querySelector<HTMLInputElement>('[name="freeze_date"]')!;
  const submit = form.querySelector<HTMLButtonElement>('button[type=submit]')!;
  const cancel = form.querySelector<HTMLButtonElement>('.cancel-bean')!;
  const message = form.querySelector<HTMLElement>('.form-message')!;
  const error = form.querySelector<HTMLElement>('.form-error')!;
  const collectionWarning = container.querySelector<HTMLElement>('.collection-warning')!;
  const list = container.querySelector<HTMLElement>('.bean-list')!;
  const count = container.querySelector<HTMLElement>('.bean-count')!;
  const title = container.querySelector<HTMLElement>('.bean-list-title')!;
  const archiveToggle = container.querySelector<HTMLButtonElement>('.bean-archive-toggle')!;
  const archivedCount = container.querySelector<HTMLElement>('.archived-count')!;
  const collectionMessage = container.querySelector<HTMLElement>('.collection-message')!;
  // Active and archived beans are mutually exclusive views of the last loaded collection.
  let showArchived = false;
  let loaded: { beans: Bean[]; counts: Map<string, number> } | null = null;
  const listStatus = container.querySelector<HTMLElement>('.list-status')!;
  const listError = container.querySelector<HTMLElement>('.list-error')!;
  let refreshVersion = 0;
  let saving = false;
  let editing: Bean | null = null;
  // The input drops line breaks, so an untouched name is compared with this.
  let initialName = '';
  let photo: string | null = null;
  let processingPhoto = false;
  let photoVersion = 0;
  const photoInput = form.querySelector<HTMLInputElement>('#bean-photo')!;
  const preview = form.querySelector<HTMLImageElement>('.photo-preview')!;
  const removePhoto = form.querySelector<HTMLButtonElement>('.remove-photo')!;
  const photoStatus = form.querySelector<HTMLElement>('.photo-status')!;
  function resetPhoto(): void {
    photoVersion++;
    processingPhoto = false;
    photoInput.disabled = removePhoto.disabled = submit.disabled = false;
    photo = null;
    photoInput.value = '';
    preview.removeAttribute('src');
    preview.hidden = removePhoto.hidden = true;
    photoStatus.textContent = '';
  }
  function resetEditor(): void {
    editing = null;
    form.reset();
    name.setCustomValidity('');
    resetPhoto();
    cancel.hidden = true;
    submit.textContent = 'Add Bean';
    toggle.firstChild!.textContent = 'Add a bean ';
    message.textContent = '';
    error.hidden = true;
  }
  function editBean(bean: Bean): void {
    if (saving) return;
    resetEditor();
    editing = bean;
    name.value = bean.name;
    initialName = name.value;
    collectionMessage.textContent = '';
    if (bean.roast_date) roastDate.value = bean.roast_date;
    else roastDate.valueAsDate = null;
    if (bean.freeze_date) freezeDate.value = bean.freeze_date;
    else freezeDate.valueAsDate = null;
    photo = bean.photo_webp ?? bean.photo_jpeg ?? null;
    if (photo) {
      preview.src = photo;
      preview.hidden = removePhoto.hidden = false;
    }
    cancel.hidden = false;
    submit.textContent = 'Save';
    toggle.firstChild!.textContent = 'Edit bean ';
    setFormOpen(true);
    name.focus({ preventScroll: true });
  }
  cancel.addEventListener('click', () => {
    if (saving) return;
    const id = editing?.id;
    resetEditor();
    setFormOpen(false);
    const card = [...list.querySelectorAll<HTMLElement>('.bean-card')].find(card => card.dataset.beanId === id);
    (card?.querySelector<HTMLButtonElement>('.bean-actions') ?? toggle).focus({ preventScroll: true });
  });
  removePhoto.addEventListener('click', resetPhoto);
  photoInput.addEventListener('change', () => {
    const file = photoInput.files?.[0];
    if (!file) return;
    const version = ++photoVersion;
    processingPhoto = true;
    photoInput.disabled = removePhoto.disabled = submit.disabled = true;
    photoStatus.textContent = 'Preparing photo…';
    error.hidden = true;
    void compressBeanPhoto(file).then(preparedPhoto => {
      if (version !== photoVersion) return;
      photo = preparedPhoto;
      preview.src = preparedPhoto;
      preview.hidden = removePhoto.hidden = false;
      photoStatus.textContent = `WebP ready · ${(beanPhotoByteLength(preparedPhoto) / 1000).toFixed(1)} kB`;
    }).catch(failure => {
      if (version !== photoVersion) return;
      photoInput.value = '';
      photoStatus.textContent = '';
      error.textContent = failure instanceof Error ? failure.message : 'Could not read this photo.';
      error.hidden = false;
    }).finally(() => {
      if (version !== photoVersion) return;
      processingPhoto = false;
      photoInput.disabled = removePhoto.disabled = submit.disabled = false;
    });
  });

  async function refresh(): Promise<void> {
    const version = ++refreshVersion;
    list.setAttribute('aria-busy', 'true');
    listStatus.textContent = 'Loading beans…';
    listError.hidden = true;
    try {
      // Archive order comes from the stored microsecond timestamps, not display strings.
      const [beans, counts] = await Promise.all([getBeans({ archivedFirst: true }), getBeanSessionCounts()]);
      if (version !== refreshVersion) return;
      loaded = { beans, counts: new Map(counts.map(row => [row.bean_id, row.count])) };
      render();
    } catch (failure) {
      if (version === refreshVersion) listError.hidden = false;
      console.error('Could not load beans and brew history.', failure);
    } finally {
      if (version === refreshVersion) {
        list.setAttribute('aria-busy', 'false');
        listStatus.textContent = '';
      }
    }
  }

  /** Keep an open edit of this bean saveable after the user archives it here. Any
   * other difference keeps the original, so real conflicts are still detected. */
  function followArchiveChange(before: Bean, after: Bean | undefined): void {
    const same = (left: Bean, right: Bean) => (['id', 'name', 'roast_date', 'freeze_date', 'created_at', 'photo_jpeg', 'photo_webp'] as const)
      .every(key => left[key] === right[key]);
    if (editing && after && editing.archived_at === before.archived_at && same(editing, before) && same(before, after)) editing = after;
  }

  async function changeArchived(bean: Bean): Promise<void> {
    const archived = !bean.archived_at;
    // The rendered bean is the original: a record changed elsewhere (for example
    // by an import) is never archived or announced under its stale details.
    try { followArchiveChange(bean, await setBeanArchived(bean.id, archived, bean)); }
    catch (failure) {
      if (failure instanceof CommittedWriteError) {
        await refresh();
        followArchiveChange(bean, loaded?.beans.find(item => item.id === bean.id));
        collectionWarning.textContent = 'The change was applied, but storage could not be confirmed. Export a backup from IO before closing this tab.';
        collectionWarning.hidden = false;
        return;
      }
      if (failure instanceof EditConflictError) {
        await refresh();
        const text = `This bean changed or was removed since it was shown. Nothing was ${archived ? 'archived' : 'unarchived'}. Review its current details, then try again.`;
        const current = list.querySelector<HTMLElement>(`.bean-card[data-bean-id="${CSS.escape(bean.id)}"] .form-error`);
        if (current) { current.textContent = text; current.hidden = false; }
        else { collectionWarning.textContent = text; collectionWarning.hidden = false; }
        return;
      }
      throw failure;
    }
    collectionMessage.textContent = archived ? `Archived ${bean.name}. Open Archived to see it again.` : `Unarchived ${bean.name}.`;
    await refresh();
    // Focus was on the card that left this view; keep it in the collection.
    if (!document.activeElement || document.activeElement === document.body) archiveToggle.focus({ preventScroll: true });
  }

  function render(): void {
    if (!loaded) return;
    const { beans, counts } = loaded;
    const archivedBeans = beans.filter(bean => bean.archived_at);
    const visible = showArchived ? archivedBeans : beans.filter(bean => !bean.archived_at);
    const expanded = list.querySelector<HTMLElement>('.bean-card.is-expanded')?.dataset.beanId;
    list.replaceChildren(...visible.map(bean => renderBean(bean, counts.get(bean.id) ?? 0, () => editBean(bean), async () => {
      try { await deleteBean(bean.id); }
      catch (failure) {
        if (failure instanceof CommittedWriteError) {
          await refresh();
          collectionWarning.textContent = 'Deletion was applied, but storage could not be confirmed. Export a backup from IO before closing this tab.';
          collectionWarning.hidden = false;
          return;
        }
        throw failure;
      }
      await refresh();
    }, () => changeArchived(bean))));
    if (expanded) list.querySelector<HTMLElement>(`.bean-card[data-bean-id="${CSS.escape(expanded)}"] .bean-summary`)?.click();
    if (!visible.length) {
      const [heading, text] = showArchived
        ? ['No archived beans', 'Swipe a finished bean right and choose Archive. Its brew history stays available here.']
        : archivedBeans.length ? ['No active beans', 'Add a bean above, or open Archived to unarchive one.']
          : ['No beans yet', 'Add your first bean above to start your collection.'];
      const empty = textElement('div', '', 'empty-state');
      empty.append(textElement('h3', heading), textElement('p', text));
      list.append(empty);
    }
    title.textContent = showArchived ? 'Archived beans' : 'Your beans';
    count.textContent = `(${visible.length})`;
    archivedCount.textContent = `(${archivedBeans.length})`;
    archiveToggle.setAttribute('aria-pressed', String(showArchived));
  }

  function setShowArchived(value: boolean): void {
    showArchived = value;
    archiveToggle.setAttribute('aria-pressed', String(value));
    collectionMessage.textContent = '';
    render();
  }
  archiveToggle.addEventListener('click', () => setShowArchived(!showArchived));

  name.addEventListener('input', () => name.setCustomValidity(''));
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    if (saving || processingPhoto) return;
    name.setCustomValidity(name.value.trim() ? '' : 'Enter a bean name.');
    if (!form.reportValidity()) return;
    void save();
  });

  async function save(): Promise<void> {
    const original = editing;
    saving = true;
    fieldset.disabled = true;
    toggle.disabled = true;
    submit.textContent = original ? 'Saving…' : 'Adding…';
    message.textContent = '';
    error.hidden = true;
    try {
      const unchangedPhoto = original && photo === (original.photo_webp ?? original.photo_jpeg ?? null);
      const input = { name: original && name.value === initialName ? original.name : name.value.trim(), roast_date: roastDate.value || null, freeze_date: freezeDate.value || null,
        photo_jpeg: unchangedPhoto ? original.photo_jpeg : photo?.startsWith('data:image/jpeg;') ? photo : null,
        photo_webp: unchangedPhoto ? original.photo_webp : photo?.startsWith('data:image/webp;') ? photo : null };
      const bean = await (original ? updateBean(original.id, input, original) : addBean(input));
      resetEditor();
      if (original) setFormOpen(false);
      // The form closes after an edit, so its own message would stay unseen until reopened.
      (original ? collectionMessage : message).textContent = `${original ? 'Saved' : 'Added'} ${bean.name}.`;
      if (!original && showArchived) setShowArchived(false);
      await refresh();
    } catch (failure) {
      console.error('Could not save bean.', failure);
      if (failure instanceof CommittedWriteError) {
        resetEditor();
        await refresh();
      }
      error.textContent = failure instanceof CommittedWriteError ? failure.message
        : (failure instanceof EditConflictError || failure instanceof DatabaseRuntimeError) ? failure.message : 'Your bean could not be saved. Your entries are still here; please try again.';
      error.hidden = false;
    } finally {
      saving = false;
      fieldset.disabled = false;
      toggle.disabled = false;
      submit.textContent = editing ? 'Save' : 'Add Bean';
      if (original && form.hidden) toggle.focus({ preventScroll: true });
    }
  }

  listError.querySelector('button')!.addEventListener('click', () => void refresh());
  return { refresh, openForm };
}
