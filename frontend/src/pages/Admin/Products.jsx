import { useCallback, useEffect, useState } from 'react';
import adminApi from '../../services/adminApi';
import { toast, errMsg } from '../../components/Toast';
import { AdminShell, Loading, ErrorState, EmptyState, Pager } from '../../components/admin/AdminShell';
import ProductCategoryManager from './ProductCategoryManager';
import useProductCategories from '../../hooks/useProductCategories';
import { categoryLabel } from '../../constants/categories';
import ProductImage from '../../components/product/ProductImage';

const inr = (value) => `₹${Number(value || 0).toLocaleString('en-IN')}`;
const emptyForm = {
  name: '', description: '', price: '', category: 'textiles', craftType: '', stock: 1, isActive: true, artisan: ''
};

// WHERE USED: /admin/products — product catalogue management (App.jsx).
// HOW USED: AdminShell product table with add/edit form, stock and active toggles; adminApi.products() to list, artisans() for owner select, createProduct()/updateProduct()/patchProduct()/deleteProduct() for CRUD.
function AdminProducts() {
  const [products, setProducts] = useState([]);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(0);
  const [total, setTotal] = useState(0);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const [artisans, setArtisans] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [stockDraft, setStockDraft] = useState({});
  const [showCategories, setShowCategories] = useState(false);
  const { categories, loading: categoriesLoading, reload: reloadCategories } = useProductCategories();

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = { page, limit: 10 };
      if (search) params.search = search;
      // QUERY: main — paginated products with optional search.
      const res = await adminApi.products(params);
      setProducts(res.data.products || []);
      setPages(res.data.pages || 0);
      setTotal(res.data.total || 0);
      const draft = {};
      (res.data.products || []).forEach((p) => { draft[p._id] = p.stock; });
      setStockDraft(draft);
    } catch (err) {
      const message = errMsg(err, 'Failed to load products');
      setError(message);
      toast.error(message);
    } finally {
      setLoading(false);
    }
  }, [page, search]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    // QUERY: main — all artisan profiles, including newly approved artisans, for the owner dropdown.
    adminApi.artisans()
      .then((res) => setArtisans(res.data.artisans || []))
      .catch((err) => toast.error(errMsg(err, 'Failed to load artisans')));
  }, []);

  const openAdd = () => {
    setEditing(null);
    setForm({
      ...emptyForm,
      category: categories.find((category) => category.name === 'textiles')?.name || categories[0]?.name || '',
      artisan: artisans[0]?._id || ''
    });
    setShowForm(true);
  };

  const openEdit = (product) => {
    setEditing(product);
    setForm({
      name: product.name,
      description: product.description,
      price: product.price,
      category: product.category,
      craftType: product.craftType,
      stock: product.stock,
      isActive: product.isActive,
      artisan: product.artisan?._id || product.artisan || ''
    });
    setShowForm(true);
  };

  // WHERE USED: Add/Edit Product form submit.
  // HOW USED: create or update the product then reload the list.
  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        ...form,
        price: Number(form.price),
        stock: Number(form.stock)
      };
      if (editing) {
        // QUERY: main — update an existing product.
        await adminApi.updateProduct(editing._id, payload);
        toast.success('Product updated');
      } else {
        // QUERY: main — create a new product.
        await adminApi.createProduct(payload);
        toast.success('Product created');
      }
      setShowForm(false);
      load();
    } catch (err) {
      toast.error(errMsg(err, 'Failed to save product'));
    } finally {
      setSaving(false);
    }
  };

  // WHERE USED: Active/Inactive button in each product row.
  // HOW USED: flip isActive via patch and reload.
  const toggleActive = async (product) => {
    setBusyId(product._id);
    try {
      // QUERY: main — activate or deactivate a product.
      await adminApi.patchProduct(product._id, { isActive: !product.isActive });
      toast.success(product.isActive ? 'Product deactivated' : 'Product activated');
      load();
    } catch (err) {
      toast.error(errMsg(err, 'Failed to update product'));
    } finally {
      setBusyId(null);
    }
  };

  // WHERE USED: Save button beside the inline stock input.
  // HOW USED: PATCH the product's stock from the draft value and reload.
  const saveStock = async (product) => {
    setBusyId(product._id);
    try {
      // QUERY: main — update product stock quantity.
      await adminApi.patchProduct(product._id, { stock: Number(stockDraft[product._id]) });
      toast.success('Stock updated');
      load();
    } catch (err) {
      toast.error(errMsg(err, 'Failed to update stock'));
    } finally {
      setBusyId(null);
    }
  };

  // WHERE USED: Delete button in each product row.
  // HOW USED: confirm() then DELETE the product and reload.
  const remove = async (product) => {
    if (!window.confirm(`Delete "${product.name}"?`)) return;
    setBusyId(product._id);
    try {
      // QUERY: main — permanently delete a product.
      await adminApi.deleteProduct(product._id);
      toast.success('Product deleted');
      load();
    } catch (err) {
      toast.error(errMsg(err, 'Failed to delete product'));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <AdminShell title="Products">
      <div className="bg-white rounded-sm border border-ink/10 p-4 mb-4 flex flex-wrap gap-3 items-center">
        <input
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
          onKeyDown={(e) => e.key === 'Enter' && load()}
          placeholder="Search products"
          className="border border-ink/10 rounded-sm px-3 py-2 text-sm flex-1 min-w-48"
        />
        <button onClick={load} className="px-4 py-2 bg-parchment text-ink-soft rounded-sm text-sm">
          Search
        </button>
        <button onClick={openAdd} className="px-4 py-2 bg-terracotta text-white rounded-sm text-sm">
          Add Product
        </button>
        <button
          onClick={() => setShowCategories((visible) => !visible)}
          className="px-4 py-2 bg-parchment text-ink-soft rounded-sm text-sm"
        >
          {showCategories ? 'Hide Categories' : 'Manage Categories'}
        </button>
        <span className="text-sm text-ink-soft">{total} products</span>
      </div>

      {showCategories && (
        <ProductCategoryManager
          categories={categories}
          onCategoriesChange={async () => {
            await reloadCategories();
            await load();
          }}
        />
      )}

      {showForm && (
        <form onSubmit={save} className="bg-white rounded-sm border border-ink/10 p-6 mb-4 grid grid-cols-1 md:grid-cols-2 gap-4">
          <h2 className="font-bold text-ink md:col-span-2">{editing ? 'Edit Product' : 'Add Product'}</h2>
          <input required minLength={2} placeholder="Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="border border-ink/10 rounded-sm px-3 py-2 text-sm" />
          <input required type="number" min="1" step="0.01" placeholder="Price" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} className="border border-ink/10 rounded-sm px-3 py-2 text-sm" />
          <textarea required placeholder="Description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="border border-ink/10 rounded-sm px-3 py-2 text-sm md:col-span-2" rows={3} />
          <select required value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="border border-ink/10 rounded-sm px-3 py-2 text-sm">
            <option value="" disabled>
              {categoriesLoading ? 'Loading categories...' : 'Select category'}
            </option>
            {categories.map((category) => (
              <option key={category._id} value={category.name}>{categoryLabel(category.name)}</option>
            ))}
          </select>
          <input required placeholder="Craft type (e.g. Block Printing)" value={form.craftType} onChange={(e) => setForm({ ...form, craftType: e.target.value })} className="border border-ink/10 rounded-sm px-3 py-2 text-sm" />
          <input required type="number" min="0" placeholder="Stock" value={form.stock} onChange={(e) => setForm({ ...form, stock: e.target.value })} className="border border-ink/10 rounded-sm px-3 py-2 text-sm" />
          <select required value={form.artisan} onChange={(e) => setForm({ ...form, artisan: e.target.value })} className="border border-ink/10 rounded-sm px-3 py-2 text-sm">
            <option value="">Select artisan</option>
            {artisans.map((a) => (
              <option key={a._id} value={a._id}>
                {a.businessName || a.user?.name || 'Unnamed artisan'}
                {a.user?.name && a.businessName && a.user.name !== a.businessName
                  ? ` — ${a.user.name}`
                  : ''}
              </option>
            ))}
          </select>
          <label className="flex items-center gap-2 text-sm text-ink-soft">
            <input type="checkbox" checked={form.isActive} onChange={(e) => setForm({ ...form, isActive: e.target.checked })} />
            Active
          </label>
          <div className="flex gap-3 md:col-span-2">
            <button type="submit" disabled={saving || categoriesLoading} className="px-4 py-2 bg-terracotta text-white rounded-sm text-sm disabled:opacity-50">
              {saving ? 'Saving...' : editing ? 'Save Changes' : 'Create Product'}
            </button>
            <button type="button" onClick={() => setShowForm(false)} className="px-4 py-2 bg-parchment text-ink-soft rounded-sm text-sm">
              Cancel
            </button>
          </div>
        </form>
      )}

      {loading && <Loading />}
      {!loading && error && <ErrorState message={error} />}
      {!loading && !error && products.length === 0 && <EmptyState message="No products found" />}

      {!loading && !error && products.length > 0 && (
        <div className="bg-white rounded-sm border border-ink/10 overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-ink-soft border-b border-ink/10">
                <th className="p-3">Product</th>
                <th className="p-3">Category</th>
                <th className="p-3">Price</th>
                <th className="p-3">Stock</th>
                <th className="p-3">Active</th>
                <th className="p-3">Actions</th>
              </tr>
            </thead>
            <tbody>
              {products.map((product) => (
                <tr key={product._id} className="border-b border-ink/5">
                  <td className="p-3">
                    <div className="flex items-center gap-3">
                      <ProductImage
                        src={product.images?.[0]}
                        alt={product.name}
                        frame="h-11 w-11 shrink-0 rounded-sm"
                        preset="thumb_140"
                      />
                      <div className="min-w-0">
                        <span className="block truncate font-medium text-ink">{product.name}</span>
                        <span className="block text-xs text-ink-faint">{product.artisan?.businessName}</span>
                      </div>
                    </div>
                  </td>
                  <td className="p-3 text-terracotta-dark">{product.category}</td>
                  <td className="p-3 text-ink">{inr(product.price)}</td>
                  <td className="p-3">
                    <div className="flex gap-1">
                      <input
                        type="number"
                        min="0"
                        value={stockDraft[product._id] ?? product.stock}
                        onChange={(e) => setStockDraft({ ...stockDraft, [product._id]: e.target.value })}
                        className="w-20 border border-ink/10 rounded px-2 py-1"
                      />
                      <button
                        onClick={() => saveStock(product)}
                        disabled={busyId === product._id}
                        className="text-terracotta-dark hover:text-ink disabled:opacity-40 text-xs"
                      >
                        Save
                      </button>
                    </div>
                  </td>
                  <td className="p-3">
                    <button
                      onClick={() => toggleActive(product)}
                      disabled={busyId === product._id}
                      className={`px-2 py-1 rounded text-xs disabled:opacity-40 ${product.isActive ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-700'}`}
                    >
                      {product.isActive ? 'Active' : 'Inactive'}
                    </button>
                  </td>
                  <td className="p-3">
                    <div className="flex gap-3">
                      <button onClick={() => openEdit(product)} className="text-terracotta-dark hover:text-ink">Edit</button>
                      <button onClick={() => remove(product)} className="text-red-600 hover:text-red-800">Delete</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Pager page={page} pages={pages} onChange={setPage} />
    </AdminShell>
  );
}

export default AdminProducts;
