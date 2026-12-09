import { useState } from 'react';
import productCategoryService from '../../services/productCategoryService';
import { toast, errMsg } from '../../components/Toast';
import { categoryLabel } from '../../constants/categories';

function ProductCategoryManager({ categories, onCategoriesChange }) {
  const [name, setName] = useState('');
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState(null);

  const resetForm = () => {
    setName('');
    setEditing(null);
  };

  const save = async (event) => {
    event.preventDefault();
    setSaving(true);
    try {
      if (editing) {
        await productCategoryService.update(editing._id, { name: name.trim() });
        toast.success('Category updated');
      } else {
        await productCategoryService.create({ name: name.trim() });
        toast.success('Category added');
      }
      resetForm();
      await onCategoriesChange();
    } catch (err) {
      toast.error(errMsg(err, 'Failed to save category'));
    } finally {
      setSaving(false);
    }
  };

  const remove = async (category) => {
    if (!window.confirm(`Delete "${categoryLabel(category.name)}"?`)) return;
    setDeletingId(category._id);
    try {
      await productCategoryService.delete(category._id);
      toast.success('Category deleted');
      await onCategoriesChange();
    } catch (err) {
      toast.error(errMsg(err, 'Failed to delete category'));
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <section className="mb-5 rounded-sm border border-ink/10 bg-white p-5">
      <h2 className="mb-1 font-display text-xl font-semibold text-ink">Manage product categories</h2>
      <p className="mb-4 text-sm text-ink-soft">
        Categories used by products appear in product and artisan listing forms.
        Categories assigned to products cannot be deleted.
      </p>

      <form onSubmit={save} className="mb-5 flex flex-wrap gap-3">
        <label className="sr-only" htmlFor="product-category-name">Category name</label>
        <input
          id="product-category-name"
          required
          minLength={2}
          maxLength={40}
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder="e.g. Home decor"
          className="min-w-52 flex-1 rounded-sm border border-ink/15 px-3 py-2 text-sm"
        />
        <button
          type="submit"
          disabled={saving}
          className="rounded-sm bg-terracotta px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
        >
          {saving ? 'Saving…' : editing ? 'Save Category' : 'Add Category'}
        </button>
        {editing && (
          <button
            type="button"
            onClick={resetForm}
            className="rounded-sm bg-parchment px-4 py-2 text-sm text-ink-soft"
          >
            Cancel
          </button>
        )}
      </form>

      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {categories.map((category) => (
          <div
            key={category._id}
            className="flex items-center justify-between gap-3 rounded-sm border border-ink/10 bg-cream px-3 py-2"
          >
            <span className="min-w-0 truncate text-sm font-medium text-ink">
              {categoryLabel(category.name)}
            </span>
            <span className="flex shrink-0 gap-3 text-sm">
              <button
                type="button"
                onClick={() => {
                  setEditing(category);
                  setName(category.name);
                }}
                className="text-terracotta-dark hover:text-ink"
              >
                Edit
              </button>
              <button
                type="button"
                onClick={() => remove(category)}
                disabled={deletingId === category._id}
                className="text-red-600 hover:text-red-800 disabled:opacity-40"
              >
                {deletingId === category._id ? 'Deleting…' : 'Delete'}
              </button>
            </span>
          </div>
        ))}
      </div>
    </section>
  );
}

export default ProductCategoryManager;
