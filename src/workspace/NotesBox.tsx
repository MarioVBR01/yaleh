/**
 * @file NotesBox.tsx
 * @description Recuadro de notas de la columna Estudio (brief, sección 5.2).
 * Se guardan en Firestore (online) o SQLite (offline). Funciona sin conexión.
 * Con el visor abierto se pliega en una barra "Notas" al pie (`collapsible`), para dejarle
 * el alto al resultado y poder escribir mientras se lee.
 */

import { useEffect, useState } from 'react';
import { ChevronDown, ChevronUp, Loader2, StickyNote, Trash2 } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { getWorkspaceStore, newId, type Note } from '../data/workspace';

export default function NotesBox({ collapsible = false }: { collapsible?: boolean }) {
  const { state } = useApp();
  const [open, setOpen] = useState(!collapsible);
  const [notes, setNotes] = useState<Note[]>([]);
  const [draft, setDraft] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const store = getWorkspaceStore(state);
  const storeKey = `${store?.kind}/${state.workspaceId}`;

  useEffect(() => {
    if (!store) return;
    store
      .listNotes()
      .then(setNotes)
      .catch(err => {
        console.error('No se pudieron cargar las notas:', err);
        setError('No se pudieron cargar las notas.');
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [storeKey]);

  const handleSave = async () => {
    const text = draft.trim();
    if (!store || !text) return;
    setSaving(true);
    setError(null);
    const note: Note = { id: newId(), text, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() };
    try {
      await store.saveNote(note);
      setNotes(prev => [...prev, note]);
      setDraft('');
    } catch (err) {
      console.error('No se pudo guardar la nota:', err);
      setError('No se pudo guardar la nota.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!store) return;
    setNotes(prev => prev.filter(n => n.id !== id));
    try {
      await store.deleteNote(id);
    } catch (err) {
      console.error('No se pudo eliminar la nota:', err);
    }
  };

  return (
    <div className={collapsible ? 'border-t border-line' : 'border-t border-line p-3.5 flex flex-col gap-2.5'} data-testid="notes-box">
      {collapsible ? (
        <button
          onClick={() => setOpen(o => !o)}
          aria-expanded={open}
          className="w-full flex items-center gap-2 px-3.5 py-2.5 text-[13px] text-ink hover:bg-surface-raised"
        >
          <StickyNote size={15} className="text-accent-soft" />
          <span className="flex-1 text-left font-medium">Notas{notes.length > 0 && ` · ${notes.length}`}</span>
          {open ? <ChevronDown size={14} className="text-ink-subtle" /> : <ChevronUp size={14} className="text-ink-subtle" />}
        </button>
      ) : (
        <h3 className="flex items-center gap-2 text-ink text-sm font-medium font-sans">
          <StickyNote size={16} className="text-accent-soft" /> Notas
        </h3>
      )}
      <div className={`flex-col gap-2.5 ${open ? 'flex' : 'hidden'} ${collapsible ? 'px-3.5 pb-3.5' : ''}`}>
      <textarea
        value={draft}
        onChange={e => setDraft(e.target.value)}
        placeholder="Escribe una nota…"
        rows={3}
        className="w-full min-h-[70px] bg-canvas border border-line focus:border-accent rounded-[10px] px-3 py-2.5 text-[13px] text-ink placeholder:text-ink-muted focus:outline-none resize-none"
      />
      <div className="flex justify-end">
        <button
          onClick={() => void handleSave()}
          disabled={saving || !draft.trim() || !store}
          className="flex items-center gap-1 h-8 px-3 rounded-[10px] text-[13px] border border-line bg-surface text-ink hover:border-ink-muted disabled:opacity-50"
        >
          {saving && <Loader2 size={12} className="animate-spin" />} Guardar nota
        </button>
      </div>
      {error && <p className="text-danger text-[11px] mt-1">{error}</p>}
      {notes.length > 0 && (
        <ul className="space-y-1.5 max-h-40 overflow-y-auto">
          {notes.map(note => (
            <li key={note.id} className="group flex gap-2 p-2 rounded-lg bg-canvas text-xs text-ink-soft">
              <p className="flex-1 whitespace-pre-wrap break-words">{note.text}</p>
              <button
                onClick={() => void handleDelete(note.id)}
                className="opacity-0 group-hover:opacity-100 text-ink-subtle hover:text-danger self-start"
                title="Eliminar nota"
              >
                <Trash2 size={12} />
              </button>
            </li>
          ))}
        </ul>
      )}
      </div>
    </div>
  );
}
