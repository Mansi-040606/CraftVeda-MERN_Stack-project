import { useState } from 'react';
import { errMsg, toast } from '../../components/Toast';

const emptyForm = {
  name: '',
  type: '',
  description: '',
  state: '',
  district: '',
  region: '',
  products: '',
  history: '',
  significance: '',
  technique: '',
  wikipediaUrl: '',
  isActive: true,
};

const toForm = (giTag) => ({
  name: giTag?.name || '',
  type: giTag?.type || '',
  description: giTag?.description || '',
  state: giTag?.location?.state || '',
  district: giTag?.location?.district || '',
  region: giTag?.location?.region || '',
  products: (giTag?.products || []).join(', '),
  history: giTag?.history || '',
  significance: giTag?.significance || '',
  technique: giTag?.technique || '',
  wikipediaUrl: giTag?.wikipediaUrl || '',
  isActive: giTag?.isActive !== false,
});

function GITagForm({ initialTag, onSubmit, onCancel }) {
  const [form, setForm] = useState(() => initialTag ? toForm(initialTag) : emptyForm);
  const [saving, setSaving] = useState(false);

  const save = async (event) => {
    event.preventDefault();
    setSaving(true);
    try {
      await onSubmit({
        name: form.name.trim(),
        type: form.type.trim(),
        description: form.description.trim(),
        location: {
          state: form.state.trim(),
          district: form.district.trim() || undefined,
          region: form.region.trim() || undefined,
        },
        products: form.products.split(',').map((product) => product.trim()).filter(Boolean),
        history: form.history.trim() || undefined,
        significance: form.significance.trim() || undefined,
        technique: form.technique.trim() || undefined,
        wikipediaUrl: form.wikipediaUrl.trim() || undefined,
        isActive: Boolean(form.isActive),
      });
    } catch (error) {
      toast.error(errMsg(error, 'Failed to save GI tag'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={save} className="bg-white rounded-sm border border-ink/10 p-6 grid grid-cols-1 md:grid-cols-2 gap-4">
      <h2 className="font-bold text-ink md:col-span-2">
        {initialTag ? 'Edit GI Tag' : 'Add GI Tag'}
      </h2>

      <label className="text-sm text-ink-soft">
        Name *
        <input
          required
          value={form.name}
          onChange={(event) => setForm({ ...form, name: event.target.value })}
          placeholder="e.g. Banarasi Brocades and Sarees"
          className="mt-1 w-full border border-ink/10 rounded-sm px-3 py-2 text-sm text-ink"
        />
      </label>

      <label className="text-sm text-ink-soft">
        Craft Type *
        <input
          required
          value={form.type}
          onChange={(event) => setForm({ ...form, type: event.target.value })}
          placeholder="e.g. Textiles"
          className="mt-1 w-full border border-ink/10 rounded-sm px-3 py-2 text-sm text-ink"
        />
      </label>

      <label className="text-sm text-ink-soft">
        State *
        <input
          required
          value={form.state}
          onChange={(event) => setForm({ ...form, state: event.target.value })}
          placeholder="e.g. Uttar Pradesh"
          className="mt-1 w-full border border-ink/10 rounded-sm px-3 py-2 text-sm text-ink"
        />
      </label>

      <label className="text-sm text-ink-soft">
        District / Region
        <div className="flex gap-2 mt-1">
          <input
            value={form.district}
            onChange={(event) => setForm({ ...form, district: event.target.value })}
            placeholder="District"
            className="w-1/2 border border-ink/10 rounded-sm px-3 py-2 text-sm text-ink"
          />
          <input
            value={form.region}
            onChange={(event) => setForm({ ...form, region: event.target.value })}
            placeholder="Region"
            className="w-1/2 border border-ink/10 rounded-sm px-3 py-2 text-sm text-ink"
          />
        </div>
      </label>

      <label className="text-sm text-ink-soft md:col-span-2">
        Description *
        <textarea
          required
          rows={3}
          value={form.description}
          onChange={(event) => setForm({ ...form, description: event.target.value })}
          className="mt-1 w-full border border-ink/10 rounded-sm px-3 py-2 text-sm text-ink"
        />
      </label>

      <label className="text-sm text-ink-soft">
        Associated Products (comma separated)
        <input
          value={form.products}
          onChange={(event) => setForm({ ...form, products: event.target.value })}
          placeholder="Silk sarees, brocade fabrics"
          className="mt-1 w-full border border-ink/10 rounded-sm px-3 py-2 text-sm text-ink"
        />
      </label>

      <label className="text-sm text-ink-soft">
        Wikipedia URL
        <input
          type="url"
          value={form.wikipediaUrl}
          onChange={(event) => setForm({ ...form, wikipediaUrl: event.target.value })}
          placeholder="https://en.wikipedia.org/..."
          className="mt-1 w-full border border-ink/10 rounded-sm px-3 py-2 text-sm text-ink"
        />
      </label>

      <label className="text-sm text-ink-soft">
        History
        <textarea
          rows={2}
          value={form.history}
          onChange={(event) => setForm({ ...form, history: event.target.value })}
          className="mt-1 w-full border border-ink/10 rounded-sm px-3 py-2 text-sm text-ink"
        />
      </label>

      <label className="text-sm text-ink-soft">
        Technique
        <textarea
          rows={2}
          value={form.technique}
          onChange={(event) => setForm({ ...form, technique: event.target.value })}
          className="mt-1 w-full border border-ink/10 rounded-sm px-3 py-2 text-sm text-ink"
        />
      </label>

      <label className="text-sm text-ink-soft md:col-span-2">
        Significance
        <textarea
          rows={2}
          value={form.significance}
          onChange={(event) => setForm({ ...form, significance: event.target.value })}
          className="mt-1 w-full border border-ink/10 rounded-sm px-3 py-2 text-sm text-ink"
        />
      </label>

      <label className="flex items-center gap-2 text-sm text-ink md:col-span-2">
        <input
          type="checkbox"
          checked={form.isActive}
          onChange={(event) => setForm({ ...form, isActive: event.target.checked })}
        />
        Active in GI Tag directory
      </label>

      <div className="md:col-span-2 flex gap-3">
        <button
          type="submit"
          disabled={saving}
          className="px-5 py-2 bg-terracotta text-white rounded-sm text-sm font-medium disabled:opacity-50"
        >
          {saving ? 'Saving…' : initialTag ? 'Save Changes' : 'Create GI Tag'}
        </button>
        <button
          type="button"
          onClick={onCancel}
          disabled={saving}
          className="px-5 py-2 bg-parchment text-ink-soft rounded-sm text-sm disabled:opacity-50"
        >
          Cancel
        </button>
      </div>
    </form>
  );
}

export default GITagForm;
