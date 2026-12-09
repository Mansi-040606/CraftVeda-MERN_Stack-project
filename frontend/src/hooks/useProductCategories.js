import { useCallback, useEffect, useState } from 'react';
import productCategoryService from '../services/productCategoryService';
import { errMsg, toast } from '../components/Toast';

const fetchCategories = async () => {
  const response = await productCategoryService.getAll();
  return response.data.categories || [];
};

export default function useProductCategories() {
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);

  const reload = useCallback(async () => {
    try {
      const loadedCategories = await fetchCategories();
      setCategories(loadedCategories);
      return loadedCategories;
    } catch (error) {
      toast.error(errMsg(error, 'Failed to load product categories'));
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetchCategories()
      .then((loadedCategories) => {
        if (active) setCategories(loadedCategories);
      })
      .catch((error) => {
        if (active) toast.error(errMsg(error, 'Failed to load product categories'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  return { categories, loading, reload };
}
