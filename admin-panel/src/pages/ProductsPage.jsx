import { Fragment, useState, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Plus,
  Search,
  Edit2,
  Trash2,
  Eye,
  Package,
  Upload,
  AlertCircle,
  Tag,
  Palette,
  ChevronDown,
  ChevronUp,
  ArrowUp,
  ArrowDown,
} from 'lucide-react';
import { useData } from '../context/DataContext';
import { useAdmin } from '../context/AdminContext';
import { formatINR } from '../utils/helpers';
import Modal from '../components/common/Modal';
import ConfirmDialog from '../components/common/ConfirmDialog';
import StatusBadge from '../components/common/StatusBadge';
import EmptyState from '../components/common/EmptyState';

export default function ProductsPage() {
  const {
    products,
    categories,
    subcategories,
    addProduct,
    updateProduct,
    deleteProduct,
    getCategoryName,
    getSubcategoryName,
  } = useData();
  const { addToast } = useAdmin();
  const [searchParams] = useSearchParams();

  // Search, Filters & Sorting
  const paramSearch = searchParams.get('search');
  const [prevParamSearch, setPrevParamSearch] = useState(paramSearch);
  const [search, setSearch] = useState(() => paramSearch || '');
  const [categoryFilter, setCategoryFilter] = useState('all');

  if (paramSearch !== prevParamSearch) {
    setPrevParamSearch(paramSearch);
    if (paramSearch !== null) setSearch(paramSearch);
  }
  const [statusFilter, setStatusFilter] = useState('all');
  const [stockFilter, setStockFilter] = useState('all');
  const [featuredFilter, setFeaturedFilter] = useState('all');
  const [sortBy, setSortBy] = useState('newest');

  // Expanded variant rows in table
  const [expandedRow, setExpandedRow] = useState(null);

  // Modals
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [viewingProduct, setViewingProduct] = useState(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState(null);

  // Helper: extract image URL whether object or string
  const getProductImageUrl = (img) => {
    if (!img) return '';
    if (typeof img === 'string') return img;
    if (typeof img === 'object' && img.url) return img.url;
    return '';
  };

  // Helper: auto calculate discount percentage
  const calculateDiscountPercentage = (orig, disc) => {
    const o = parseFloat(orig);
    const d = parseFloat(disc);
    if (!o || o <= 0) return 0;
    if (!d || d < 0) return 0;
    if (d >= o) return 0;
    return Math.round(((o - d) / o) * 100);
  };

  // Product Form State
  const initialFormState = {
    name: '',
    slug: '',
    description: '',
    categoryId: categories[0]?.id || '',
    subcategoryId: '',
    brand: 'KILLEON BAGS',
    material: 'Full-Grain Italian Calfskin',
    baseSku: 'KB-BAG',
    status: 'active',
    isFeatured: false,
    isBestseller: false,
    isNew: true,
    images: [],
    seoTitle: '',
    seoDescription: '',
    specifications: {
      material: '',
      dimensions: '',
      weight: '',
      capacity: '',
      laptopCompatibility: '',
      compartments: '',
      pockets: '',
      closureType: '',
      strapType: '',
      handleType: '',
      waterResistance: '',
      suitableFor: '',
      carryingStyle: '',
      additionalSpecs: '',
    },
    variants: [
      {
        id: 'var-1',
        name: 'Standard Edition',
        sku: 'KB-BAG-001',
        colorName: 'Classic Black',
        colorCode: '#1C1917',
        styleName: 'Matte Gunmetal Hardware',
        originalPrice: '',
        comparePrice: '',
        discountedPrice: '',
        price: '',
        discountPercentage: 0,
        stock: 10,
        status: 'active',
        images: [],
        image: '',
      },
    ],
  };

  const [formData, setFormData] = useState(initialFormState);
  const [formError, setFormError] = useState('');
  const [newImageUrl, setNewImageUrl] = useState('');
  const [variantUrlInputs, setVariantUrlInputs] = useState({});
  const [selectedFiles, setSelectedFiles] = useState([]); // [{ file, name, size, previewUrl }]
  const [removeImageIds, setRemoveImageIds] = useState([]); // Array of publicId or url to remove on update
  const [variantPendingFiles, setVariantPendingFiles] = useState({}); // { [variantId]: [{ file, name, size, previewUrl }] }
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Available subcategories for chosen category
  const availableSubcategories = useMemo(() => {
    return subcategories.filter((s) => s.categoryId === formData.categoryId);
  }, [subcategories, formData.categoryId]);

  // Compute stock stats per product
  const getProductStockStats = (product) => {
    const totalStock = product.variants?.reduce((sum, v) => sum + (Number(v.stock) || 0), 0) || 0;
    const hasLowStock = product.variants?.some((v) => Number(v.stock) > 0 && Number(v.stock) <= 3);

    let stockStatus = 'in-stock';
    if (totalStock === 0) stockStatus = 'out-of-stock';
    else if (hasLowStock || totalStock <= 5) stockStatus = 'low-stock';

    return { totalStock, stockStatus, variantCount: product.variants?.length || 0 };
  };

  // Filtered & Sorted Products
  const filteredProducts = useMemo(() => {
    return products
      .filter((prod) => {
        const matchesSearch =
          prod.name.toLowerCase().includes(search.toLowerCase()) ||
          prod.baseSku?.toLowerCase().includes(search.toLowerCase()) ||
          prod.variants?.some((v) => v.sku?.toLowerCase().includes(search.toLowerCase()));

        const matchesCategory = categoryFilter === 'all' || prod.categoryId === categoryFilter;
        const matchesStatus = statusFilter === 'all' || prod.status === statusFilter;

        const { stockStatus } = getProductStockStats(prod);
        const matchesStock = stockFilter === 'all' || stockStatus === stockFilter;

        const matchesFeatured =
          featuredFilter === 'all' ||
          (featuredFilter === 'featured' && prod.isFeatured) ||
          (featuredFilter === 'bestseller' && prod.isBestseller) ||
          (featuredFilter === 'new' && prod.isNew);

        return matchesSearch && matchesCategory && matchesStatus && matchesStock && matchesFeatured;
      })
      .sort((a, b) => {
        if (sortBy === 'newest') return new Date(b.createdAt || 0) - new Date(a.createdAt || 0);
        if (sortBy === 'name-asc') return a.name.localeCompare(b.name);
        if (sortBy === 'name-desc') return b.name.localeCompare(a.name);
        if (sortBy === 'price-low') return (a.basePrice || 0) - (b.basePrice || 0);
        if (sortBy === 'price-high') return (b.basePrice || 0) - (a.basePrice || 0);
        if (sortBy === 'stock-low') {
          const sA = a.variants?.reduce((s, v) => s + (v.stock || 0), 0) || 0;
          const sB = b.variants?.reduce((s, v) => s + (v.stock || 0), 0) || 0;
          return sA - sB;
        }
        return 0;
      });
  }, [products, search, categoryFilter, statusFilter, stockFilter, featuredFilter, sortBy]);

  // Cleanup preview object URLs
  const cleanupPreviews = () => {
    selectedFiles.forEach((item) => {
      if (item?.previewUrl) URL.revokeObjectURL(item.previewUrl);
    });
    // Also clean up variant pending file previews
    Object.values(variantPendingFiles).forEach((files) => {
      files.forEach((item) => {
        if (item?.previewUrl) URL.revokeObjectURL(item.previewUrl);
      });
    });
    setSelectedFiles([]);
    setRemoveImageIds([]);
    setVariantPendingFiles({});
  };

  // Open Create Form
  const handleOpenCreate = () => {
    cleanupPreviews();
    setEditingProduct(null);
    setFormData({
      ...initialFormState,
      categoryId: categories[0]?.id || '',
      subcategoryId: '',
    });
    setFormError('');
    setVariantUrlInputs({});
    setIsFormOpen(true);
  };

  // Open Edit Form
  const handleOpenEdit = (product) => {
    cleanupPreviews();
    setEditingProduct(product);
    const normalizedVariants = (product.variants || []).map((v, i) => {
      const orig = v.originalPrice !== undefined ? v.originalPrice : (v.comparePrice !== undefined ? v.comparePrice : v.price);
      const disc = v.discountedPrice !== undefined ? v.discountedPrice : v.price;
      const pct = v.discountPercentage !== undefined ? v.discountPercentage : calculateDiscountPercentage(orig, disc);
      const imgs = Array.isArray(v.images) && v.images.length > 0
        ? v.images.map(getProductImageUrl).filter(Boolean)
        : (v.image ? [getProductImageUrl(v.image)] : (product.images || []).map(getProductImageUrl).filter(Boolean));

      return {
        id: v.id || `var-${Date.now()}-${i}`,
        productId: product.id || product._id,
        name: v.name || `${v.colorName || 'Variant'} Edition`,
        colorName: v.colorName || 'Default',
        colorCode: v.colorCode || '#3D2314',
        styleName: v.styleName || '',
        sku: v.sku || `${product.baseSku || 'KB-BAG'}-00${i + 1}`,
        originalPrice: orig !== undefined && orig !== null ? orig : '',
        comparePrice: orig !== undefined && orig !== null ? orig : '',
        discountedPrice: disc !== undefined && disc !== null ? disc : '',
        price: disc !== undefined && disc !== null ? disc : '',
        discountPercentage: pct,
        stock: typeof v.stock === 'number' ? v.stock : 10,
        status: v.status || 'active',
        images: imgs,
        image: imgs[0] || '',
      };
    });

    setFormData({
      name: product.name,
      slug: product.slug,
      description: product.description || '',
      categoryId: product.categoryId,
      subcategoryId: product.subcategoryId || '',
      brand: product.brand || 'KILLEON BAGS',
      material: product.material || '',
      baseSku: product.baseSku || '',
      status: product.status || 'active',
      isFeatured: !!product.isFeatured,
      isBestseller: !!product.isBestseller,
      isNew: !!product.isNew,
      images: product.images || [],
      seoTitle: product.seoTitle || '',
      seoDescription: product.seoDescription || '',
      specifications: {
        material: product.specifications?.material || product.material || '',
        dimensions: product.specifications?.dimensions || product.dimensions || '',
        weight: product.specifications?.weight || product.weight || '',
        capacity: product.specifications?.capacity || '',
        laptopCompatibility: product.specifications?.laptopCompatibility || '',
        compartments: product.specifications?.compartments || '',
        pockets: product.specifications?.pockets || '',
        closureType: product.specifications?.closureType || '',
        strapType: product.specifications?.strapType || '',
        handleType: product.specifications?.handleType || '',
        waterResistance: product.specifications?.waterResistance || '',
        suitableFor: product.specifications?.suitableFor || '',
        carryingStyle: product.specifications?.carryingStyle || '',
        additionalSpecs: product.specifications?.additionalSpecifications || product.specifications?.additionalSpecs || '',
      },
      variants: normalizedVariants.length > 0 ? normalizedVariants : initialFormState.variants,
    });
    setFormError('');
    setVariantUrlInputs({});
    setIsFormOpen(true);
  };

  // Variant Management inside Form
  const handleAddVariant = () => {
    const nextIdx = formData.variants.length + 1;
    const colorPresets = [
      { name: 'Navy Blue', code: '#1E293B', style: 'Polished Silver Hardware', orig: 899, disc: 699 },
      { name: 'Caramel Tan', code: '#9C6644', style: 'Polished Gold Hardware', orig: 799, disc: 599 },
      { name: 'Ivory Cream', code: '#F4EFEA', style: 'Brushed Nickel Finish', orig: 849, disc: 649 },
      { name: 'Olive Green', code: '#3E4E3A', style: 'Antiqued Bronze', orig: 899, disc: 699 },
      { name: 'Burgundy Wine', code: '#5C1D24', style: 'Antique Brass Accents', orig: 949, disc: 749 },
    ];
    const pick = colorPresets[(nextIdx - 1) % colorPresets.length];
    const discountPct = calculateDiscountPercentage(pick.orig, pick.disc);

    const newVariant = {
      id: `var-new-${Date.now()}-${nextIdx}`,
      name: `${pick.name} Edition`,
      sku: `${formData.baseSku || 'KB-BAG'}-00${nextIdx}`,
      colorName: pick.name,
      colorCode: pick.code,
      styleName: pick.style,
      originalPrice: pick.orig,
      comparePrice: pick.orig,
      discountedPrice: pick.disc,
      price: pick.disc,
      discountPercentage: discountPct,
      stock: 8,
      status: 'active',
      images: [],
      image: '',
    };

    setFormData((prev) => ({
      ...prev,
      variants: [...prev.variants, newVariant],
    }));
  };

  const handleUpdateVariant = (index, field, value) => {
    setFormData((prev) => {
      const nextVariants = [...prev.variants];
      const target = { ...nextVariants[index], [field]: value };

      if (field === 'originalPrice' || field === 'discountedPrice') {
        const orig = field === 'originalPrice' ? value : (target.originalPrice ?? target.comparePrice ?? '');
        const disc = field === 'discountedPrice' ? value : (target.discountedPrice ?? target.price ?? '');
        target.originalPrice = orig;
        target.comparePrice = orig;
        target.discountedPrice = disc;
        target.price = disc;
        target.discountPercentage = calculateDiscountPercentage(orig, disc);
      }

      nextVariants[index] = target;
      return { ...prev, variants: nextVariants };
    });
  };

  const handleMoveVariant = (index, direction) => {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= formData.variants.length) return;
    setFormData((prev) => {
      const next = [...prev.variants];
      const [item] = next.splice(index, 1);
      next.splice(targetIdx, 0, item);
      return { ...prev, variants: next };
    });
  };

  const handleRemoveVariant = (index) => {
    if (formData.variants.length <= 1) {
      setFormError('Product must have at least one variant.');
      return;
    }
    const variantName = formData.variants[index]?.colorName || `Variant #${index + 1}`;
    if (window.confirm(`Are you sure you want to remove variant "${variantName}"?`)) {
      setFormData((prev) => ({
        ...prev,
        variants: prev.variants.filter((_, i) => i !== index),
      }));
    }
  };

  // Variant-specific image gallery actions
  const handleAddVariantImageUrl = (variantIndex) => {
    const url = (variantUrlInputs[variantIndex] || '').trim();
    if (!url) return;
    setFormData((prev) => {
      const nextVariants = [...prev.variants];
      const target = nextVariants[variantIndex];
      const nextImages = [...(target.images || []), url];
      nextVariants[variantIndex] = {
        ...target,
        images: nextImages,
        image: nextImages[0] || '',
      };
      return { ...prev, variants: nextVariants };
    });
    setVariantUrlInputs((prev) => ({ ...prev, [variantIndex]: '' }));
  };

  const handleVariantFileUpload = (variantIndex, files) => {
    const filesArr = Array.isArray(files) ? files : [files];
    if (!filesArr.length) return;
    const variantId = formData.variants[variantIndex]?.id;
    if (!variantId) return;

    const validFiles = [];
    for (const file of filesArr) {
      if (!file) continue;
      if (!['image/jpeg', 'image/png', 'image/webp', 'image/jpg'].includes(file.type)) {
        addToast(`File "${file.name}" ignored: Only JPG, PNG, and WebP are allowed.`, 'error');
        continue;
      }
      if (file.size > 5 * 1024 * 1024) {
        addToast(`File "${file.name}" ignored: File size exceeds 5MB limit.`, 'error');
        continue;
      }
      validFiles.push({
        file,
        name: file.name,
        size: (file.size / 1024).toFixed(1) + ' KB',
        previewUrl: URL.createObjectURL(file),
      });
    }

    if (validFiles.length === 0) return;

    setVariantPendingFiles((prev) => ({
      ...prev,
      [variantId]: [...(prev[variantId] || []), ...validFiles],
    }));
  };

  const handleRemoveVariantImage = (variantIndex, imgIndex) => {
    const variant = formData.variants[variantIndex];
    const img = variant?.images?.[imgIndex];

    // If it's an existing Cloudinary image (object with publicId or URL string starting with http), queue for removal
    if (img) {
      const isExistingCloudinary =
        (typeof img === 'object' && img.publicId) ||
        (typeof img === 'string' && img.startsWith('http'));
      if (isExistingCloudinary) {
        const targetId = typeof img === 'object' ? (img.publicId || img.url) : img;
        if (targetId) {
          setRemoveImageIds((prev) => [...prev, targetId]);
        }
      }
    }

    setFormData((prev) => {
      const nextVariants = [...prev.variants];
      const target = nextVariants[variantIndex];
      const nextImages = (target.images || []).filter((_, i) => i !== imgIndex);
      nextVariants[variantIndex] = {
        ...target,
        images: nextImages,
        image: nextImages[0] || '',
      };
      return { ...prev, variants: nextVariants };
    });
  };

  const handleRemoveVariantPendingFile = (variantId, fileIndex) => {
    setVariantPendingFiles((prev) => {
      const files = [...(prev[variantId] || [])];
      const removed = files.splice(fileIndex, 1);
      if (removed[0]?.previewUrl) URL.revokeObjectURL(removed[0].previewUrl);
      return { ...prev, [variantId]: files };
    });
  };

  // General media gallery actions (Cloudinary files & URLs)
  const handleSelectFiles = (e) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;

    const validFiles = [];
    for (const file of files) {
      if (!['image/jpeg', 'image/png', 'image/webp', 'image/jpg'].includes(file.type)) {
        addToast(`File "${file.name}" ignored: Only JPG, PNG, and WebP are allowed.`, 'error');
        continue;
      }
      if (file.size > 5 * 1024 * 1024) {
        addToast(`File "${file.name}" ignored: File size exceeds 5MB limit.`, 'error');
        continue;
      }
      validFiles.push({
        file,
        name: file.name,
        size: (file.size / 1024).toFixed(1) + ' KB',
        previewUrl: URL.createObjectURL(file),
      });
    }

    setSelectedFiles((prev) => [...prev, ...validFiles]);
    e.target.value = '';
  };

  const handleRemoveSelectedFile = (index) => {
    setSelectedFiles((prev) => {
      const item = prev[index];
      if (item?.previewUrl) URL.revokeObjectURL(item.previewUrl);
      return prev.filter((_, i) => i !== index);
    });
  };

  const handleQueueExistingImageRemoval = (img) => {
    const targetId = typeof img === 'object' && img.publicId ? img.publicId : (typeof img === 'string' ? img : img.url);
    if (targetId) {
      setRemoveImageIds((prev) => [...prev, targetId]);
    }
    setFormData((prev) => ({
      ...prev,
      images: prev.images.filter((item) => {
        const itemId = typeof item === 'object' ? (item.publicId || item.url) : item;
        return itemId !== targetId;
      }),
    }));
  };

  const handleAddImage = () => {
    if (!newImageUrl.trim()) return;
    setFormData((prev) => ({
      ...prev,
      images: [...prev.images, newImageUrl.trim()],
    }));
    setNewImageUrl('');
  };

  const handleRemoveImage = (index) => {
    const img = formData.images[index];
    handleQueueExistingImageRemoval(img);
  };

  // Submit Handler
  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');

    if (!formData.name.trim()) {
      setFormError('Product title is required.');
      return;
    }

    if (!formData.categoryId) {
      setFormError('Please select a category.');
      return;
    }

    if (!formData.variants || formData.variants.length === 0) {
      setFormError('You must configure at least one product variant.');
      return;
    }

    // Validate variants
    const skuSet = new Set();
    for (const [vIdx, v] of formData.variants.entries()) {
      const vSku = v.sku?.trim().toUpperCase();
      if (!vSku) {
        setFormError(`Variant #${vIdx + 1} (${v.colorName || 'Unnamed'}) requires a unique SKU.`);
        return;
      }
      if (skuSet.has(vSku)) {
        setFormError(`Duplicate SKU "${vSku}" found among your variants. Every variant must have a unique SKU.`);
        return;
      }
      skuSet.add(vSku);

      const origPrice = Number(v.originalPrice !== undefined ? v.originalPrice : v.comparePrice);
      const discPrice = Number(v.discountedPrice !== undefined ? v.discountedPrice : v.price);

      if (origPrice < 0 || discPrice < 0) {
        setFormError(`Prices for variant "${v.colorName || vSku}" cannot be negative.`);
        return;
      }
      if (Number(v.stock) < 0) {
        setFormError(`Stock for variant "${v.colorName || vSku}" cannot be negative.`);
        return;
      }
      if (origPrice > 0 && discPrice > origPrice) {
        setFormError(`Variant "${v.colorName || vSku}": Discounted price (₹${discPrice}) cannot exceed original price (₹${origPrice}).`);
        return;
      }
    }

    // Auto-derive basePrice and comparePrice for catalog sorting/listing from active variants
    const activeVariants = formData.variants.filter((v) => v.status === 'active');
    const primaryVar = activeVariants[0] || formData.variants[0];
    const derivedBasePrice = primaryVar
      ? Number(primaryVar.discountedPrice !== undefined ? primaryVar.discountedPrice : primaryVar.price) || 0
      : 0;
    const derivedComparePrice = primaryVar
      ? Number(primaryVar.originalPrice !== undefined ? primaryVar.originalPrice : primaryVar.comparePrice) || null
      : null;

    const processedVariants = formData.variants.map((v) => {
      const orig = Number(v.originalPrice !== undefined ? v.originalPrice : v.comparePrice) || 0;
      const disc = Number(v.discountedPrice !== undefined ? v.discountedPrice : v.price) || 0;
      const pct = calculateDiscountPercentage(orig, disc);
      const varImages = Array.isArray(v.images) && v.images.length > 0 ? v.images : (v.image ? [v.image] : []);

      return {
        ...v,
        id: v.id || `var-${Date.now()}-${Math.random().toString(36).substr(2, 6)}`,
        name: v.name || `${v.colorName || 'Variant'} Edition`,
        colorName: v.colorName?.trim() || 'Default',
        colorCode: v.colorCode || '#3D2314',
        styleName: v.styleName?.trim() || '',
        sku: v.sku?.trim().toUpperCase(),
        originalPrice: orig,
        comparePrice: orig,
        discountedPrice: disc,
        price: disc,
        discountPercentage: pct,
        stock: Math.max(0, Number(v.stock) || 0),
        status: v.status || 'active',
        images: varImages,
        image: varImages[0] || '',
      };
    });

    // Build FormData for multipart upload with Cloudinary
    const fd = new FormData();
    fd.append('name', formData.name.trim());
    if (formData.slug) fd.append('slug', formData.slug.trim());
    fd.append('description', formData.description || '');
    fd.append('categoryId', formData.categoryId);
    if (formData.subcategoryId) fd.append('subcategoryId', formData.subcategoryId);
    fd.append('brand', formData.brand || 'KILLEON BAGS');
    fd.append('material', formData.material || '');
    fd.append('baseSku', formData.baseSku || '');
    fd.append('status', formData.status || 'active');
    fd.append('isFeatured', String(formData.isFeatured));
    fd.append('isBestseller', String(formData.isBestseller));
    fd.append('isNew', String(formData.isNew));
    fd.append('basePrice', String(derivedBasePrice));
    if (derivedComparePrice !== null && derivedComparePrice !== undefined) {
      fd.append('comparePrice', String(derivedComparePrice));
    }
    fd.append('seoTitle', formData.seoTitle || '');
    fd.append('seoDescription', formData.seoDescription || '');

    // Validate optional specification field lengths
    const specs = formData.specifications || {};
    for (const [key, val] of Object.entries(specs)) {
      if (typeof val !== 'string') continue;
      const limit = key === 'additionalSpecs' ? 2000 : 200;
      if (val.trim().length > limit) {
        setFormError(`Specification "${key}" cannot exceed ${limit} characters.`);
        return;
      }
    }

    // Serialize specifications object (include both additionalSpecifications and additionalSpecs for schema sync)
    fd.append('specifications', JSON.stringify({
      ...specs,
      additionalSpecifications: specs.additionalSpecs || '',
    }));

    // Append JSON serialized variants (strip any blob/data URLs from variant images — only real URLs remain)
    const cleanedVariants = processedVariants.map((v) => {
      const cleanImages = Array.isArray(v.images)
        ? v.images.filter((img) => {
            const url = typeof img === 'object' ? img.url : img;
            return typeof url === 'string' && url.startsWith('http');
          })
        : [];
      // ProductImageSchema expects image objects, not bare URL strings.
      const normalizedImages = cleanImages.map((img) =>
        typeof img === 'string'
          ? { url: img, publicId: '' }
          : { url: img.url, publicId: img.publicId || '' }
      );
      return {
        ...v,
        images: normalizedImages,
        image: normalizedImages[0]?.url || '',
        imagePublicId: normalizedImages[0]?.publicId || v.imagePublicId || '',
      };
    });
    fd.append('variants', JSON.stringify(cleanedVariants));

    // Append existing images if editing
    if (formData.images && formData.images.length > 0) {
      fd.append('existingImages', JSON.stringify(formData.images));
    }

    // Append removeImageIds if any were queued for deletion
    if (removeImageIds && removeImageIds.length > 0) {
      fd.append('removeImageIds', JSON.stringify(removeImageIds));
    }

    // Append new binary files for Cloudinary
    selectedFiles.forEach(({ file }) => {
      fd.append('images', file);
    });

    // Append variant image files and build manifest mapping each file to its variant
    const variantImageManifest = [];
    let variantFileIndex = 0;
    for (const [varId, files] of Object.entries(variantPendingFiles)) {
      if (!Array.isArray(files)) continue;
      for (const item of files) {
        fd.append('variantImages', item.file);
        variantImageManifest.push({ variantId: varId, fileIndex: variantFileIndex });
        variantFileIndex++;
      }
    }
    if (variantImageManifest.length > 0) {
      fd.append('variantImageManifest', JSON.stringify(variantImageManifest));
    }

    setIsSubmitting(true);
    try {
      if (editingProduct) {
        const prodId = editingProduct._id || editingProduct.id;
        const res = await updateProduct(prodId, fd);
        if (!res.success) {
          setFormError(res.error || 'Failed to update product');
          setIsSubmitting(false);
          return;
        }
        addToast(`Product "${formData.name}" updated successfully.`, 'success');
      } else {
        const res = await addProduct(fd);
        if (!res.success) {
          setFormError(res.error || 'Failed to create product');
          setIsSubmitting(false);
          return;
        }
        addToast(`Product "${formData.name}" created with ${processedVariants.length} variant(s).`, 'success');
      }

      cleanupPreviews();
      setIsFormOpen(false);
    } catch (err) {
      setFormError(err.message || 'An unexpected error occurred.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Delete Action
  const handleDelete = async () => {
    if (!deleteConfirmId) return;

    try {
      const res = await deleteProduct(deleteConfirmId);
      if (!res.success) {
        addToast(res.error || 'Failed to delete product', 'error', 6000);
      } else {
        addToast('Product removed from catalogue.', 'success');
      }
    } catch (err) {
      addToast(err.message || 'Failed to delete product', 'error', 6000);
    } finally {
      setDeleteConfirmId(null);
    }
  };

  return (
    <div className="management-page">
      {/* Page Title & Breadcrumb Header */}
      <div className="page-header">
        <div>
          <h1 className="page-title">Product Catalogue Management</h1>
          <p className="page-subtitle">
            Manage luxury bag inventory, multi-colour styles, real variant SKUs and pricing.
          </p>
        </div>
        <button
          className="btn btn-primary"
          onClick={handleOpenCreate}
          id="btn-add-product"
        >
          <Plus size={16} />
          Add Product
        </button>
      </div>

      {/* Toolbar */}
      <div className="management-toolbar">
        <div className="management-filters">
          <div className="search-bar-wrapper" style={{ minWidth: 240 }}>
            <Search size={15} className="search-bar-icon" />
            <input
              type="text"
              className="search-bar-input"
              placeholder="Search product or SKU…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              id="product-search-input"
            />
          </div>

          <select
            className="filter-select"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            id="product-category-filter"
          >
            <option value="all">All Categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>

          <select
            className="filter-select"
            value={stockFilter}
            onChange={(e) => setStockFilter(e.target.value)}
            id="product-stock-filter"
          >
            <option value="all">All Stock Levels</option>
            <option value="in-stock">In Stock</option>
            <option value="low-stock">Low Stock (≤ 5)</option>
            <option value="out-of-stock">Out of Stock</option>
          </select>

          <select
            className="filter-select"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            id="product-status-filter"
          >
            <option value="all">All Statuses</option>
            <option value="active">Active</option>
            <option value="draft">Draft</option>
            <option value="archived">Archived</option>
          </select>

          <select
            className="filter-select"
            value={featuredFilter}
            onChange={(e) => setFeaturedFilter(e.target.value)}
            id="product-featured-filter"
          >
            <option value="all">All Badges</option>
            <option value="featured">Featured Only</option>
            <option value="bestseller">Bestsellers</option>
            <option value="new">New Arrivals</option>
          </select>

          <select
            className="filter-select"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            id="product-sort-select"
          >
            <option value="newest">Sort: Newest First</option>
            <option value="name-asc">Sort: Name (A-Z)</option>
            <option value="price-low">Sort: Price (Low → High)</option>
            <option value="price-high">Sort: Price (High → Low)</option>
            <option value="stock-low">Sort: Stock (Low → High)</option>
          </select>
        </div>

        <div className="table-cell-muted">
          Showing <strong>{filteredProducts.length}</strong> of{' '}
          <strong>{products.length}</strong> products
        </div>
      </div>

      {/* Products Table */}
      <div className="admin-card">
        {filteredProducts.length === 0 ? (
          <EmptyState
            icon={Package}
            title="No products found"
            description="No items match your active filters or search terms."
            action={
              (search || categoryFilter !== 'all' || stockFilter !== 'all' || statusFilter !== 'all' || featuredFilter !== 'all') ? (
                <button
                  className="btn btn-secondary btn-sm"
                  onClick={() => {
                    setSearch('');
                    setCategoryFilter('all');
                    setStockFilter('all');
                    setStatusFilter('all');
                    setFeaturedFilter('all');
                  }}
                >
                  Clear Filters
                </button>
              ) : (
                <button className="btn btn-primary btn-sm" onClick={handleOpenCreate}>
                  <Plus size={14} /> Add Product
                </button>
              )
            }
          />
        ) : (
          <div className="admin-table-wrapper">
            <table className="admin-table" id="products-table">
              <thead>
                <tr>
                  <th style={{ width: 30 }}></th>
                  <th>Product</th>
                  <th>Category</th>
                  <th>Base SKU</th>
                  <th>Price</th>
                  <th>Variants</th>
                  <th>Total Stock</th>
                  <th>Status</th>
                  <th className="table-col-actions">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredProducts.map((prod) => {
                  const { totalStock, stockStatus, variantCount } = getProductStockStats(prod);
                  const isExpanded = expandedRow === prod.id;
                  const thumb = getProductImageUrl(prod.images?.[0] || prod.variants?.[0]?.image || prod.imageUrls?.[0]);

                  return (
                    <Fragment key={prod._id || prod.id}>
                      <tr>
                        <td>
                          <button
                            className="btn btn-ghost btn-sm btn-icon"
                            onClick={() => setExpandedRow(isExpanded ? null : prod.id)}
                            title={isExpanded ? 'Collapse variants' : 'Expand variants'}
                          >
                            {isExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                          </button>
                        </td>
                        <td>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                            {thumb ? (
                              <img
                                src={thumb}
                                alt={prod.name}
                                style={{
                                  width: 44,
                                  height: 44,
                                  borderRadius: 'var(--radius-sm)',
                                  objectFit: 'cover',
                                  border: '1px solid var(--color-border)',
                                }}
                              />
                            ) : (
                              <div
                                style={{
                                  width: 44,
                                  height: 44,
                                  borderRadius: 'var(--radius-sm)',
                                  backgroundColor: 'var(--color-cream-surface)',
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                }}
                              >
                                <Package size={18} />
                              </div>
                            )}
                            <div>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                <span className="table-cell-bold">{prod.name}</span>
                                {prod.isFeatured && (
                                  <span
                                    className="status-badge"
                                    style={{ background: '#FFF3CD', color: '#856404', fontSize: '10px' }}
                                  >
                                    Featured
                                  </span>
                                )}
                                {prod.isBestseller && (
                                  <span
                                    className="status-badge"
                                    style={{ background: '#E2E3E5', color: '#383D41', fontSize: '10px' }}
                                  >
                                    Bestseller
                                  </span>
                                )}
                              </div>
                              <div className="table-cell-muted">
                                {prod.brand || 'KILLEON BAGS'} • {prod.material || 'Leather'}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td>
                          <div>
                            <span className="table-cell-bold" style={{ fontSize: 'var(--font-size-xs)' }}>
                              {getCategoryName(prod.categoryId)}
                            </span>
                            {prod.subcategoryId && (
                              <div className="table-cell-muted" style={{ fontSize: '11px' }}>
                                ↳ {getSubcategoryName(prod.subcategoryId)}
                              </div>
                            )}
                          </div>
                        </td>
                        <td>
                          <code style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-secondary)' }}>
                            {prod.baseSku || '—'}
                          </code>
                        </td>
                        <td>
                          <div>
                            <span className="table-cell-bold">{formatINR(prod.basePrice)}</span>
                            {prod.comparePrice && (
                              <div style={{ fontSize: '11px', textDecoration: 'line-through', color: 'var(--color-text-muted)' }}>
                                {formatINR(prod.comparePrice)}
                              </div>
                            )}
                          </div>
                        </td>
                        <td>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                            <span className="status-badge status-neutral">
                              <Palette size={11} />
                              {variantCount} variant{variantCount > 1 ? 's' : ''}
                            </span>
                          </div>
                          {/* Colour Swatches preview */}
                          <div style={{ display: 'flex', gap: '3px', marginTop: '4px' }}>
                            {prod.variants?.map((v) => (
                              <span
                                key={v.id}
                                className="color-swatch"
                                style={{ backgroundColor: v.colorCode || '#888', width: 12, height: 12 }}
                                title={`${v.colorName} (${v.stock} in stock)`}
                              />
                            ))}
                          </div>
                        </td>
                        <td>
                          <span className={`stock-pill stock-${stockStatus === 'in-stock' ? 'in' : stockStatus === 'low-stock' ? 'low' : 'out'}`}>
                            {totalStock} units
                          </span>
                        </td>
                        <td>
                          <StatusBadge status={prod.status} />
                        </td>
                        <td className="table-col-actions">
                          <div className="table-actions">
                            <button
                              className="btn btn-ghost btn-sm btn-icon"
                              onClick={() => setViewingProduct(prod)}
                              title="View Product Details"
                              aria-label={`View ${prod.name} details`}
                            >
                              <Eye size={15} />
                            </button>
                            <button
                              className="btn btn-ghost btn-sm btn-icon"
                              onClick={() => handleOpenEdit(prod)}
                              title="Edit Product & Variants"
                              aria-label={`Edit ${prod.name}`}
                            >
                              <Edit2 size={15} />
                            </button>
                            <button
                              className="btn btn-ghost btn-sm btn-icon action-delete"
                              onClick={() => setDeleteConfirmId(prod.id)}
                              title="Delete Product"
                              aria-label={`Delete ${prod.name}`}
                              style={{ color: 'var(--color-error)' }}
                            >
                              <Trash2 size={15} />
                            </button>
                          </div>
                        </td>
                      </tr>

                      {/* Expanded Variant Sub-Table */}
                      {isExpanded && (
                        <tr style={{ backgroundColor: 'var(--color-cream-surface)' }}>
                          <td colSpan={9} style={{ padding: 'var(--space-md) var(--space-xl)' }}>
                            <div style={{ fontSize: 'var(--font-size-xs)', fontWeight: 'bold', marginBottom: '8px', color: 'var(--color-primary-chocolate)' }}>
                              Real Variant Breakdown for "{prod.name}"
                            </div>
                            <table style={{ width: '100%', fontSize: 'var(--font-size-xs)', borderCollapse: 'collapse' }}>
                              <thead>
                                <tr style={{ borderBottom: '1px solid var(--color-border)', textAlign: 'left', color: 'var(--color-text-muted)' }}>
                                  <th style={{ padding: '6px 8px' }}>Color / Swatch</th>
                                  <th style={{ padding: '6px 8px' }}>Style / Hardware</th>
                                  <th style={{ padding: '6px 8px' }}>Unique SKU</th>
                                  <th style={{ padding: '6px 8px' }}>Original Price</th>
                                  <th style={{ padding: '6px 8px' }}>Discounted Price</th>
                                  <th style={{ padding: '6px 8px' }}>Discount</th>
                                  <th style={{ padding: '6px 8px' }}>Stock Qty</th>
                                  <th style={{ padding: '6px 8px' }}>Photos</th>
                                  <th style={{ padding: '6px 8px' }}>Status</th>
                                </tr>
                              </thead>
                              <tbody>
                                {prod.variants?.map((v) => {
                                  const orig = v.originalPrice ?? v.comparePrice ?? v.price;
                                  const disc = v.discountedPrice ?? v.price;
                                  const pct = v.discountPercentage || calculateDiscountPercentage(orig, disc);
                                  return (
                                    <tr key={v.id} style={{ borderBottom: '1px solid rgba(0,0,0,0.05)' }}>
                                      <td style={{ padding: '6px 8px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                                        <span
                                          className="color-swatch"
                                          style={{ backgroundColor: v.colorCode || '#333' }}
                                        />
                                        <strong>{v.colorName}</strong>
                                      </td>
                                      <td style={{ padding: '6px 8px' }}>{v.styleName || 'Standard'}</td>
                                      <td style={{ padding: '6px 8px' }}>
                                        <code>{v.sku}</code>
                                      </td>
                                      <td style={{ padding: '6px 8px', color: 'var(--color-text-muted)', textDecoration: pct > 0 ? 'line-through' : 'none' }}>
                                        {formatINR(orig)}
                                      </td>
                                      <td style={{ padding: '6px 8px', fontWeight: 'bold', color: 'var(--color-primary-chocolate)' }}>
                                        {formatINR(disc)}
                                      </td>
                                      <td style={{ padding: '6px 8px' }}>
                                        {pct > 0 ? (
                                          <span className="discount-calc-badge" style={{ padding: '1px 6px', fontSize: '10px' }}>
                                            {pct}% OFF
                                          </span>
                                        ) : (
                                          <span style={{ color: 'var(--color-text-muted)' }}>—</span>
                                        )}
                                      </td>
                                      <td style={{ padding: '6px 8px' }}>
                                        <span className={v.stock <= 3 ? 'text-bold' : ''} style={{ color: v.stock === 0 ? 'var(--color-error)' : v.stock <= 3 ? 'var(--color-warning)' : 'inherit' }}>
                                          {v.stock} units
                                        </span>
                                      </td>
                                      <td style={{ padding: '6px 8px' }}>
                                        <span style={{ fontSize: '11px', color: 'var(--color-text-secondary)' }}>
                                          {(v.images?.length || (v.image ? 1 : 0))} image{(v.images?.length || (v.image ? 1 : 0)) !== 1 ? 's' : ''}
                                        </span>
                                      </td>
                                      <td style={{ padding: '6px 8px' }}>
                                        <StatusBadge status={v.status || 'active'} />
                                      </td>
                                    </tr>
                                  );
                                })}
                              </tbody>
                            </table>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Comprehensive Add/Edit Product Modal */}
      <Modal
        isOpen={isFormOpen}
        onClose={() => setIsFormOpen(false)}
        title={editingProduct ? `Edit Product: ${editingProduct.name}` : 'Add New Handcrafted Product'}
        size="lg"
        footer={
          <>
            <button className="btn btn-secondary" onClick={() => setIsFormOpen(false)} disabled={isSubmitting}>
              Cancel
            </button>
            <button className="btn btn-primary" onClick={handleSubmit} id="product-submit-btn" disabled={isSubmitting}>
              {isSubmitting
                ? 'Uploading to Cloudinary & Saving...'
                : (editingProduct ? 'Save Product & Variants' : 'Create Product')}
            </button>
          </>
        }
      >
        <form onSubmit={handleSubmit} style={{ maxHeight: '72vh', overflowY: 'auto', paddingRight: '4px' }}>
          {formError && (
            <div className="alert alert-error" style={{ marginBottom: 'var(--space-md)' }}>
              <AlertCircle size={16} />
              <span>{formError}</span>
            </div>
          )}

          {/* Section 1: Product Information (Shared across all colours) */}
          <div className="form-section">
            <h3 className="form-section-title">1. Product Information</h3>
            <p className="form-section-desc">Core descriptive details and shared specifications common to all colour variations.</p>

            <div className="form-grid-2">
              <div className="form-group">
                <label className="form-label form-label-required">Product Name / Title</label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="e.g. Sovereign Executive Leather Briefcase"
                  value={formData.name}
                  onChange={(e) => setFormData((prev) => ({ ...prev, name: e.target.value }))}
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label">Base SKU / Product Code</label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="e.g. KB-OFF-001"
                  value={formData.baseSku}
                  onChange={(e) => setFormData((prev) => ({ ...prev, baseSku: e.target.value }))}
                />
              </div>
            </div>

            <div className="form-grid-2">
              <div className="form-group">
                <label className="form-label form-label-required">Category</label>
                <select
                  className="form-select"
                  value={formData.categoryId}
                  onChange={(e) => setFormData((prev) => ({ ...prev, categoryId: e.target.value, subcategoryId: '' }))}
                  required
                >
                  <option value="" disabled>Select category</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label className="form-label">Subcategory</label>
                <select
                  className="form-select"
                  value={formData.subcategoryId}
                  onChange={(e) => setFormData((prev) => ({ ...prev, subcategoryId: e.target.value }))}
                >
                  <option value="">None (Primary Category Only)</option>
                  {availableSubcategories.map((s) => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="form-grid-3">
              <div className="form-group">
                <label className="form-label">Brand</label>
                <input
                  type="text"
                  className="form-input"
                  value={formData.brand}
                  onChange={(e) => setFormData((prev) => ({ ...prev, brand: e.target.value }))}
                />
              </div>

              <div className="form-group">
                <label className="form-label">Material & Craftsmanship</label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="e.g. Full-Grain Vachetta Leather"
                  value={formData.material}
                  onChange={(e) => setFormData((prev) => ({ ...prev, material: e.target.value }))}
                />
              </div>

              <div className="form-group">
                <label className="form-label">Catalogue Status</label>
                <select
                  className="form-select"
                  value={formData.status}
                  onChange={(e) => setFormData((prev) => ({ ...prev, status: e.target.value }))}
                >
                  <option value="active">Active (Visible)</option>
                  <option value="draft">Draft (Hidden)</option>
                  <option value="archived">Archived</option>
                </select>
              </div>
            </div>

            <div className="form-group">
              <label className="form-label">Full Description</label>
              <textarea
                className="form-textarea"
                placeholder="Detailed story, interior lining, dimensions, hardware details..."
                value={formData.description}
                onChange={(e) => setFormData((prev) => ({ ...prev, description: e.target.value }))}
                rows={3}
              />
            </div>

            <div style={{ display: 'flex', gap: 'var(--space-xl)', flexWrap: 'wrap', marginTop: 'var(--space-xs)' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: 'var(--font-size-sm)', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={formData.isFeatured}
                  onChange={(e) => setFormData((prev) => ({ ...prev, isFeatured: e.target.checked }))}
                />
                Featured Collection
              </label>

              <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: 'var(--font-size-sm)', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={formData.isBestseller}
                  onChange={(e) => setFormData((prev) => ({ ...prev, isBestseller: e.target.checked }))}
                />
                Bestseller Badge
              </label>

              <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: 'var(--font-size-sm)', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={formData.isNew}
                  onChange={(e) => setFormData((prev) => ({ ...prev, isNew: e.target.checked }))}
                />
                New Arrival
              </label>
            </div>
          </div>

          {/* Section 2: Product Variants (Colours & Styles) with Individual Pricing & Galleries */}
          <div className="form-section">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 'var(--space-xs)' }}>
              <div>
                <h3 className="form-section-title">2. Product Variants (Colours & Styles)</h3>
                <p className="form-section-desc" style={{ marginBottom: 0 }}>
                  Each variant is managed independently with its own color swatch, pricing, discount, stock, and gallery images.
                </p>
              </div>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={handleAddVariant}
                id="btn-add-variant"
              >
                <Plus size={14} /> Add Variant
              </button>
            </div>

            <div style={{ marginTop: 'var(--space-md)' }}>
              {formData.variants.map((variant, index) => (
                <div
                  key={variant.id || index}
                  className={`variant-card ${variant.status === 'inactive' ? 'inactive' : ''}`}
                >
                  <div className="variant-card-header">
                    <span className="variant-card-title">
                      <span className="color-swatch" style={{ backgroundColor: variant.colorCode || '#3D2314' }} />
                      Variant #{index + 1}: {variant.name || variant.colorName || 'New Variant'}
                      {variant.status === 'inactive' && (
                        <span style={{ fontSize: '11px', color: 'var(--color-error)', marginLeft: '6px' }}>
                          (Inactive)
                        </span>
                      )}
                    </span>
                    <div className="variant-card-header-actions">
                      <button
                        type="button"
                        className="variant-reorder-btn"
                        onClick={() => handleMoveVariant(index, -1)}
                        disabled={index === 0}
                        title="Move variant up"
                        aria-label="Move variant up"
                      >
                        <ArrowUp size={14} />
                      </button>
                      <button
                        type="button"
                        className="variant-reorder-btn"
                        onClick={() => handleMoveVariant(index, 1)}
                        disabled={index === formData.variants.length - 1}
                        title="Move variant down"
                        aria-label="Move variant down"
                      >
                        <ArrowDown size={14} />
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => handleRemoveVariant(index)}
                        style={{ color: 'var(--color-error)' }}
                        title="Remove variant"
                        aria-label={`Remove variant ${variant.colorName || index + 1}`}
                      >
                        <Trash2 size={14} /> Remove
                      </button>
                    </div>
                  </div>

                  {/* Identification & Color Swatch */}
                  <div className="form-grid-4">
                    <div className="form-group">
                      <label className="form-label form-label-required">Variant Name</label>
                      <input
                        type="text"
                        className="form-input"
                        placeholder="e.g. Black Obsidian"
                        value={variant.name || ''}
                        onChange={(e) => handleUpdateVariant(index, 'name', e.target.value)}
                        required
                      />
                    </div>

                    <div className="form-group">
                      <label className="form-label form-label-required">Colour Name</label>
                      <input
                        type="text"
                        className="form-input"
                        placeholder="e.g. Black"
                        value={variant.colorName || ''}
                        onChange={(e) => handleUpdateVariant(index, 'colorName', e.target.value)}
                        required
                      />
                    </div>

                    <div className="form-group">
                      <label className="form-label">Colour Swatch</label>
                      <div className="color-input-wrapper">
                        <input
                          type="color"
                          className="color-picker-input"
                          value={variant.colorCode || '#3D2314'}
                          onChange={(e) => handleUpdateVariant(index, 'colorCode', e.target.value)}
                        />
                        <input
                          type="text"
                          className="form-input"
                          placeholder="#3D2314"
                          value={variant.colorCode || ''}
                          onChange={(e) => handleUpdateVariant(index, 'colorCode', e.target.value)}
                          style={{ fontFamily: 'monospace' }}
                        />
                      </div>
                    </div>

                    <div className="form-group">
                      <label className="form-label">Style / Hardware</label>
                      <input
                        type="text"
                        className="form-input"
                        placeholder="e.g. Brushed Brass"
                        value={variant.styleName || ''}
                        onChange={(e) => handleUpdateVariant(index, 'styleName', e.target.value)}
                      />
                    </div>
                  </div>

                  {/* Pricing, Automatic Discount & Inventory */}
                  <div className="form-grid-4" style={{ marginTop: 'var(--space-xs)' }}>
                    <div className="form-group">
                      <label className="form-label form-label-required">Variant SKU</label>
                      <input
                        type="text"
                        className="form-input"
                        placeholder="e.g. KB-OFF-001-BLK"
                        value={variant.sku || ''}
                        onChange={(e) => handleUpdateVariant(index, 'sku', e.target.value)}
                        required
                      />
                    </div>

                    <div className="form-group">
                      <label className="form-label form-label-required">Original Price (₹)</label>
                      <input
                        type="number"
                        min="0"
                        step="1"
                        className="form-input"
                        placeholder="e.g. 899"
                        value={variant.originalPrice ?? variant.comparePrice ?? ''}
                        onChange={(e) => handleUpdateVariant(index, 'originalPrice', e.target.value)}
                        required
                      />
                    </div>

                    <div className="form-group">
                      <label className="form-label form-label-required">Discounted Price (₹)</label>
                      <input
                        type="number"
                        min="0"
                        step="1"
                        className="form-input"
                        placeholder="e.g. 699"
                        value={variant.discountedPrice ?? variant.price ?? ''}
                        onChange={(e) => handleUpdateVariant(index, 'discountedPrice', e.target.value)}
                        required
                      />
                    </div>

                    <div className="form-group">
                      <label className="form-label form-label-required">Stock Quantity</label>
                      <input
                        type="number"
                        min="0"
                        step="1"
                        className="form-input"
                        placeholder="e.g. 10"
                        value={variant.stock ?? ''}
                        onChange={(e) => handleUpdateVariant(index, 'stock', e.target.value)}
                        required
                      />
                    </div>
                  </div>

                  {/* Calculated Discount Feedback & Status Row */}
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      flexWrap: 'wrap',
                      gap: 'var(--space-sm)',
                      background: 'rgba(61, 35, 20, 0.04)',
                      padding: '8px 12px',
                      borderRadius: 'var(--radius-sm)',
                      marginTop: 'var(--space-xs)',
                    }}
                  >
                    <div className="discount-calc-badge">
                      <Tag size={13} />
                      <span>
                        {Number(variant.originalPrice ?? variant.comparePrice) > 0 ? (
                          Number(variant.discountedPrice ?? variant.price) < Number(variant.originalPrice ?? variant.comparePrice) ? (
                            <>
                              Auto-Calculated Discount: <strong>{variant.discountPercentage || calculateDiscountPercentage(variant.originalPrice ?? variant.comparePrice, variant.discountedPrice ?? variant.price)}% OFF</strong> ({formatINR(Number(variant.originalPrice ?? variant.comparePrice) - Number(variant.discountedPrice ?? variant.price))} savings)
                            </>
                          ) : Number(variant.discountedPrice ?? variant.price) === Number(variant.originalPrice ?? variant.comparePrice) ? (
                            <>Selling at Full Original Price (0% Discount)</>
                          ) : (
                            <span style={{ color: 'var(--color-error)' }}>
                              Discounted price is higher than original price
                            </span>
                          )
                        ) : (
                          <>Enter original price and discounted price to calculate discount percentage</>
                        )}
                      </span>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <label style={{ fontSize: 'var(--font-size-xs)', fontWeight: 'bold', color: 'var(--color-text-secondary)' }}>
                        Variant Status:
                      </label>
                      <select
                        className="form-select form-select-sm"
                        style={{ width: 'auto', padding: '4px 8px', fontSize: 'var(--font-size-xs)' }}
                        value={variant.status || 'active'}
                        onChange={(e) => handleUpdateVariant(index, 'status', e.target.value)}
                      >
                        <option value="active">Active (Available)</option>
                        <option value="inactive">Inactive (Hidden)</option>
                      </select>
                    </div>
                  </div>

                  {/* Variant-Specific Image Gallery */}
                  <div style={{ marginTop: 'var(--space-md)' }}>
                    <label className="form-label" style={{ marginBottom: '6px' }}>
                      Variant Photo Gallery (Specific to {variant.colorName || 'this colour'})
                    </label>
                    <div className="variant-image-gallery">
                      {/* Existing images (from DB / Cloudinary URLs) */}
                      {variant.images?.map((img, imgIdx) => (
                        <div key={`existing-${imgIdx}`} className="variant-image-thumb">
                          <img src={typeof img === 'object' ? img.url : img} alt={`${variant.colorName || 'Variant'} photo ${imgIdx + 1}`} />
                          <button
                            type="button"
                            className="thumb-remove-btn"
                            onClick={() => handleRemoveVariantImage(index, imgIdx)}
                            title="Remove image"
                            aria-label="Remove image"
                          >
                            ×
                          </button>
                          {imgIdx === 0 && (
                            <span className="thumb-primary-tag">Primary</span>
                          )}
                        </div>
                      ))}

                      {/* Pending variant file uploads (not yet sent to server) */}
                      {(variantPendingFiles[variant.id] || []).map((item, pIdx) => (
                        <div key={`pending-${pIdx}`} className="variant-image-thumb" style={{ position: 'relative' }}>
                          <img src={item.previewUrl} alt={item.name} />
                          <button
                            type="button"
                            className="thumb-remove-btn"
                            onClick={() => handleRemoveVariantPendingFile(variant.id, pIdx)}
                            title="Remove pending file"
                            aria-label="Remove pending file"
                          >
                            ×
                          </button>
                          <span style={{
                            position: 'absolute', bottom: 2, left: 2,
                            background: 'var(--color-primary-chocolate)', color: '#fff',
                            fontSize: '8px', padding: '1px 3px', borderRadius: '2px', fontWeight: 600
                          }}>
                            New ({item.size})
                          </span>
                        </div>
                      ))}

                      <label
                        className="image-upload-box"
                        style={{ width: 68, height: 68, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: 4, cursor: 'pointer' }}
                        title="Upload photo from computer"
                      >
                        <input
                          type="file"
                          multiple
                          accept="image/jpeg,image/png,image/webp,image/jpg"
                          style={{ display: 'none' }}
                          onChange={(e) => {
                            const files = Array.from(e.target.files || []);
                            if (files.length > 0) {
                              handleVariantFileUpload(index, files);
                              e.target.value = '';
                            }
                          }}
                        />
                        <Upload size={16} style={{ color: 'var(--color-warm-accent)', marginBottom: 2 }} />
                        <span style={{ fontSize: '9px' }}>Upload</span>
                      </label>
                    </div>

                    <div style={{ display: 'flex', gap: 'var(--space-xs)', marginTop: '8px' }}>
                      <input
                        type="url"
                        className="form-input form-input-sm"
                        placeholder={`Paste image URL for ${variant.colorName || 'this variant'}...`}
                        value={variantUrlInputs[index] || ''}
                        onChange={(e) => setVariantUrlInputs((prev) => ({ ...prev, [index]: e.target.value }))}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleAddVariantImageUrl(index);
                          }
                        }}
                      />
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => handleAddVariantImageUrl(index)}
                      >
                        Add Photo URL
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Section 3: Product Imagery & Cloudinary Upload */}
          <div className="form-section">
            <h3 className="form-section-title">3. Product Images & Cloudinary Upload</h3>
            <p className="form-section-desc">
              Upload product photos directly to Cloudinary. Accepted formats: JPG, PNG, WebP (up to 5MB each). Multiple files supported.
            </p>

            <div className="multi-image-grid" style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--space-md)', alignItems: 'flex-start' }}>
              {/* Existing Images from Database */}
              {formData.images.map((img, idx) => (
                <div key={`existing-${idx}`} className="image-preview-wrapper" style={{ position: 'relative' }}>
                  <img
                    src={getProductImageUrl(img)}
                    alt={`Product ${idx + 1}`}
                    className="image-preview-img"
                    style={{ width: 100, height: 100, objectFit: 'cover', borderRadius: 'var(--radius-sm)', border: '1px solid var(--color-border)' }}
                  />
                  <button
                    type="button"
                    className="image-preview-remove"
                    onClick={() => handleRemoveImage(idx)}
                    title="Remove image from database and Cloudinary"
                    style={{
                      position: 'absolute',
                      top: 4,
                      right: 4,
                      background: 'rgba(220, 38, 38, 0.9)',
                      color: '#fff',
                      border: 'none',
                      borderRadius: '50%',
                      width: 20,
                      height: 20,
                      cursor: 'pointer',
                      fontSize: '12px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    ×
                  </button>
                  {idx === 0 && (
                    <span
                      style={{
                        position: 'absolute',
                        bottom: 4,
                        left: 4,
                        background: 'rgba(0,0,0,0.75)',
                        color: '#fff',
                        fontSize: '9px',
                        padding: '2px 4px',
                        borderRadius: '2px',
                        fontWeight: 600,
                      }}
                    >
                      Cover
                    </span>
                  )}
                </div>
              ))}

              {/* Newly Selected Files Pending Upload */}
              {selectedFiles.map((item, idx) => (
                <div key={`pending-${idx}`} className="image-preview-wrapper" style={{ position: 'relative' }}>
                  <img
                    src={item.previewUrl}
                    alt={item.name}
                    className="image-preview-img"
                    style={{ width: 100, height: 100, objectFit: 'cover', borderRadius: 'var(--radius-sm)', border: '2px solid var(--color-primary-chocolate)' }}
                  />
                  <button
                    type="button"
                    className="image-preview-remove"
                    onClick={() => handleRemoveSelectedFile(idx)}
                    title="Remove selected file"
                    style={{
                      position: 'absolute',
                      top: 4,
                      right: 4,
                      background: 'rgba(220, 38, 38, 0.9)',
                      color: '#fff',
                      border: 'none',
                      borderRadius: '50%',
                      width: 20,
                      height: 20,
                      cursor: 'pointer',
                      fontSize: '12px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    ×
                  </button>
                  <span
                    style={{
                      position: 'absolute',
                      bottom: 4,
                      left: 4,
                      background: 'var(--color-primary-chocolate)',
                      color: '#fff',
                      fontSize: '9px',
                      padding: '2px 4px',
                      borderRadius: '2px',
                      fontWeight: 600,
                    }}
                  >
                    New ({item.size})
                  </span>
                </div>
              ))}

              {/* Multiple File Upload Box */}
              <label
                className="image-upload-box"
                style={{
                  width: 100,
                  height: 100,
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  padding: 8,
                  border: '2px dashed var(--color-border)',
                  borderRadius: 'var(--radius-sm)',
                  cursor: 'pointer',
                  backgroundColor: 'var(--color-cream-surface)',
                  textAlign: 'center',
                }}
              >
                <input
                  type="file"
                  multiple
                  accept="image/jpeg,image/png,image/webp,image/jpg"
                  style={{ display: 'none' }}
                  onChange={handleSelectFiles}
                />
                <Upload size={20} style={{ color: 'var(--color-warm-accent)', marginBottom: 4 }} />
                <span style={{ fontSize: '11px', fontWeight: 600 }}>Upload Photos</span>
                <span style={{ fontSize: '9px', color: 'var(--color-text-muted)' }}>JPG, PNG, WebP</span>
              </label>
            </div>

            {/* Direct URL input fallback */}
            <div style={{ display: 'flex', gap: 'var(--space-xs)', marginTop: 'var(--space-md)' }}>
              <input
                type="url"
                className="form-input"
                placeholder="Or paste an existing Cloudinary / HTTPS image URL..."
                value={newImageUrl}
                onChange={(e) => setNewImageUrl(e.target.value)}
              />
              <button type="button" className="btn btn-secondary" onClick={handleAddImage}>
                Add URL
              </button>
            </div>
          </div>

          {/* Section 4: SEO Configurations */}
          <div className="form-section">
            <h3 className="form-section-title">4. Search Engine Optimization (SEO)</h3>
            <p className="form-section-desc">Enhance organic visibility on Google and search engines.</p>

            <div className="form-group">
              <label className="form-label">SEO Meta Title</label>
              <input
                type="text"
                className="form-input"
                placeholder="e.g. The Sovereign Leather Tote | KILLEON BAGS"
                value={formData.seoTitle}
                onChange={(e) => setFormData((prev) => ({ ...prev, seoTitle: e.target.value }))}
              />
            </div>

            <div className="form-group">
              <label className="form-label">SEO Meta Description</label>
              <textarea
                className="form-textarea"
                placeholder="Concise 150-160 character summary of the bag for search snippets..."
                value={formData.seoDescription}
                onChange={(e) => setFormData((prev) => ({ ...prev, seoDescription: e.target.value }))}
                rows={2}
              />
            </div>
          </div>

          {/* Section 5: Technical Specifications & Fit */}
          <div className="form-section">
            <h3 className="form-section-title">5. Technical Specifications &amp; Fit</h3>
            <p className="form-section-desc">
              Detailed product specifications, compatibility information, and carrying style details shown to customers on the product page.
            </p>

            {/* Row 1: Material & Dimensions */}
            <div className="form-grid-2">
              <div className="form-group">
                <label className="form-label">Material</label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="e.g. Full-Grain Vegan Leather, 1000D Ballistic Nylon"
                  value={formData.specifications.material}
                  onChange={(e) => setFormData((prev) => ({ ...prev, specifications: { ...prev.specifications, material: e.target.value } }))}
                />
                <span className="form-helper">Primary exterior and lining materials</span>
              </div>
              <div className="form-group">
                <label className="form-label">Dimensions (L × W × H)</label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="e.g. 40 cm × 12 cm × 30 cm"
                  value={formData.specifications.dimensions}
                  onChange={(e) => setFormData((prev) => ({ ...prev, specifications: { ...prev.specifications, dimensions: e.target.value } }))}
                />
                <span className="form-helper">External bag dimensions in cm or inches</span>
              </div>
            </div>

            {/* Row 2: Weight & Capacity */}
            <div className="form-grid-2">
              <div className="form-group">
                <label className="form-label">Weight</label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="e.g. 850 g / 1.2 kg"
                  value={formData.specifications.weight}
                  onChange={(e) => setFormData((prev) => ({ ...prev, specifications: { ...prev.specifications, weight: e.target.value } }))}
                />
                <span className="form-helper">Empty bag weight</span>
              </div>
              <div className="form-group">
                <label className="form-label">Capacity / Volume</label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="e.g. 20 Litres / 25 L"
                  value={formData.specifications.capacity}
                  onChange={(e) => setFormData((prev) => ({ ...prev, specifications: { ...prev.specifications, capacity: e.target.value } }))}
                />
                <span className="form-helper">Total internal volume</span>
              </div>
            </div>

            {/* Row 3: Laptop Compatibility & Compartments */}
            <div className="form-grid-2">
              <div className="form-group">
                <label className="form-label">Laptop Compatibility</label>
                <input
                  type="text"
                  className="form-input"
                  placeholder='e.g. Up to 15.6" Laptop, Fits 14" Ultrabook'
                  value={formData.specifications.laptopCompatibility}
                  onChange={(e) => setFormData((prev) => ({ ...prev, specifications: { ...prev.specifications, laptopCompatibility: e.target.value } }))}
                />
                <span className="form-helper">Supported laptop screen sizes</span>
              </div>
              <div className="form-group">
                <label className="form-label">Number of Compartments</label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="e.g. 3 Main Compartments"
                  value={formData.specifications.compartments}
                  onChange={(e) => setFormData((prev) => ({ ...prev, specifications: { ...prev.specifications, compartments: e.target.value } }))}
                />
              </div>
            </div>

            {/* Row 4: Pockets & Closure */}
            <div className="form-grid-2">
              <div className="form-group">
                <label className="form-label">Number of Pockets</label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="e.g. 6 Pockets (2 exterior, 4 interior)"
                  value={formData.specifications.pockets}
                  onChange={(e) => setFormData((prev) => ({ ...prev, specifications: { ...prev.specifications, pockets: e.target.value } }))}
                />
              </div>
              <div className="form-group">
                <label className="form-label">Closure Type</label>
                <select
                  className="form-select"
                  value={formData.specifications.closureType}
                  onChange={(e) => setFormData((prev) => ({ ...prev, specifications: { ...prev.specifications, closureType: e.target.value } }))}
                >
                  <option value="">Select closure type…</option>
                  <option value="YKK Zip">YKK Zip</option>
                  <option value="Magnetic Snap">Magnetic Snap</option>
                  <option value="Roll-Top">Roll-Top</option>
                  <option value="Drawstring">Drawstring</option>
                  <option value="Buckle & Flap">Buckle &amp; Flap</option>
                  <option value="Combination Lock">Combination Lock</option>
                  <option value="Hook & Loop">Hook &amp; Loop (Velcro)</option>
                  <option value="Zip + Magnetic Snap">Zip + Magnetic Snap</option>
                  <option value="Open Top">Open Top</option>
                  <option value="Other">Other</option>
                </select>
              </div>
            </div>

            {/* Row 5: Strap & Handle */}
            <div className="form-grid-2">
              <div className="form-group">
                <label className="form-label">Strap Type</label>
                <select
                  className="form-select"
                  value={formData.specifications.strapType}
                  onChange={(e) => setFormData((prev) => ({ ...prev, specifications: { ...prev.specifications, strapType: e.target.value } }))}
                >
                  <option value="">Select strap type…</option>
                  <option value="Single Shoulder Strap">Single Shoulder Strap</option>
                  <option value="Adjustable Shoulder Strap">Adjustable Shoulder Strap</option>
                  <option value="Detachable Shoulder Strap">Detachable Shoulder Strap</option>
                  <option value="Dual Backpack Straps">Dual Backpack Straps</option>
                  <option value="Luggage Trolley Strap">Luggage Trolley Strap</option>
                  <option value="No Strap">No Strap</option>
                  <option value="Shoulder + Backpack">Shoulder + Backpack</option>
                  <option value="Other">Other</option>
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Handle Type</label>
                <select
                  className="form-select"
                  value={formData.specifications.handleType}
                  onChange={(e) => setFormData((prev) => ({ ...prev, specifications: { ...prev.specifications, handleType: e.target.value } }))}
                >
                  <option value="">Select handle type…</option>
                  <option value="Top Grab Handle">Top Grab Handle</option>
                  <option value="Double Top Handle">Double Top Handle</option>
                  <option value="Leather Wrapped Handle">Leather Wrapped Handle</option>
                  <option value="Padded Handle">Padded Handle</option>
                  <option value="No Handle">No Handle</option>
                  <option value="Other">Other</option>
                </select>
              </div>
            </div>

            {/* Row 6: Water Resistance & Suitable For */}
            <div className="form-grid-2">
              <div className="form-group">
                <label className="form-label">Water Resistance</label>
                <select
                  className="form-select"
                  value={formData.specifications.waterResistance}
                  onChange={(e) => setFormData((prev) => ({ ...prev, specifications: { ...prev.specifications, waterResistance: e.target.value } }))}
                >
                  <option value="">Select level…</option>
                  <option value="Water Resistant">Water Resistant (Coated)</option>
                  <option value="Waterproof">Waterproof</option>
                  <option value="Splash Proof">Splash Proof</option>
                  <option value="Not Water Resistant">Not Water Resistant</option>
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Suitable For</label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="e.g. Office, Travel, College, Gym"
                  value={formData.specifications.suitableFor}
                  onChange={(e) => setFormData((prev) => ({ ...prev, specifications: { ...prev.specifications, suitableFor: e.target.value } }))}
                />
                <span className="form-helper">Comma-separated use cases</span>
              </div>
            </div>

            {/* Row 7: Fit / Carrying Style */}
            <div className="form-group">
              <label className="form-label">Fit / Carrying Style</label>
              <select
                className="form-select"
                value={formData.specifications.carryingStyle}
                onChange={(e) => setFormData((prev) => ({ ...prev, specifications: { ...prev.specifications, carryingStyle: e.target.value } }))}
              >
                <option value="">Select carrying style…</option>
                <option value="Backpack">Backpack (Both Shoulders)</option>
                <option value="Single Shoulder">Single Shoulder / Messenger</option>
                <option value="Crossbody">Crossbody</option>
                <option value="Hand Carry / Briefcase">Hand Carry / Briefcase</option>
                <option value="Tote (Hand + Shoulder)">Tote (Hand + Shoulder)</option>
                <option value="Waist / Belt Pack">Waist / Belt Pack</option>
                <option value="Duffel / Weekend">Duffel / Weekend Carry</option>
                <option value="Convertible">Convertible (Multiple Styles)</option>
              </select>
            </div>

            {/* Additional Specifications */}
            <div className="form-group">
              <label className="form-label">Additional Specifications</label>
              <textarea
                className="form-textarea"
                placeholder="e.g. RFID-blocking pocket, USB charging port, padded laptop sleeve, air-mesh back panel, anti-theft zipper, trolley pass-through sleeve..."
                value={formData.specifications.additionalSpecs}
                onChange={(e) => setFormData((prev) => ({ ...prev, specifications: { ...prev.specifications, additionalSpecs: e.target.value } }))}
                rows={3}
              />
              <span className="form-helper">Any extra features or technical details not covered above</span>
            </div>
          </div>
        </form>
      </Modal>

      {/* Product Details Preview Modal */}
      <Modal
        isOpen={!!viewingProduct}
        onClose={() => setViewingProduct(null)}
        title="Product Catalogue Preview"
        size="lg"
        footer={
          <button className="btn btn-secondary" onClick={() => setViewingProduct(null)}>
            Close Preview
          </button>
        }
      >
        {viewingProduct && (
          <div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.5fr', gap: 'var(--space-lg)', marginBottom: 'var(--space-lg)' }}>
              <div>
                <img
                  src={getProductImageUrl(viewingProduct.images?.[0] || viewingProduct.variants?.[0]?.image || viewingProduct.imageUrls?.[0])}
                  alt={viewingProduct.name}
                  style={{
                    width: '100%',
                    height: 240,
                    objectFit: 'cover',
                    borderRadius: 'var(--radius-md)',
                    border: '1px solid var(--color-border)',
                  }}
                />
                <div style={{ display: 'flex', gap: '6px', marginTop: '8px', overflowX: 'auto' }}>
                  {(viewingProduct.images?.length > 0 ? viewingProduct.images : (viewingProduct.imageUrls || [])).map((img, i) => (
                    <img
                      key={i}
                      src={getProductImageUrl(img)}
                      alt=""
                      style={{ width: 44, height: 44, objectFit: 'cover', borderRadius: '4px', border: '1px solid var(--color-border)' }}
                    />
                  ))}
                </div>
              </div>

              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <div>
                    <span style={{ fontSize: 'var(--font-size-xs)', textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--color-warm-accent)', fontWeight: 'bold' }}>
                      {viewingProduct.brand || 'KILLEON BAGS'} • {getCategoryName(viewingProduct.categoryId)}
                    </span>
                    <h2 style={{ fontFamily: 'var(--font-heading)', fontSize: 'var(--font-size-2xl)', marginTop: '4px' }}>
                      {viewingProduct.name}
                    </h2>
                  </div>
                  <StatusBadge status={viewingProduct.status} />
                </div>

                <div style={{ fontSize: 'var(--font-size-xl)', fontWeight: 'bold', color: 'var(--color-primary-chocolate)', margin: 'var(--space-sm) 0' }}>
                  {formatINR(viewingProduct.basePrice)}
                  {viewingProduct.comparePrice && (
                    <span style={{ fontSize: 'var(--font-size-sm)', textDecoration: 'line-through', color: 'var(--color-text-muted)', marginLeft: '8px' }}>
                      {formatINR(viewingProduct.comparePrice)}
                    </span>
                  )}
                </div>

                <p style={{ fontSize: 'var(--font-size-sm)', color: 'var(--color-text-secondary)', marginBottom: 'var(--space-md)' }}>
                  {viewingProduct.description}
                </p>

                <div style={{ background: 'var(--color-cream-surface)', padding: 'var(--space-sm) var(--space-md)', borderRadius: 'var(--radius-sm)', fontSize: 'var(--font-size-xs)' }}>
                  <div><strong>Material:</strong> {viewingProduct.material}</div>
                  <div><strong>Base SKU:</strong> {viewingProduct.baseSku}</div>
                  <div><strong>URL Path:</strong> /products/{viewingProduct.slug}</div>
                </div>

                {/* Technical Specifications preview */}
                {viewingProduct.specifications && Object.values(viewingProduct.specifications).some(Boolean) && (
                  <div style={{ background: 'var(--color-cream-surface)', padding: 'var(--space-sm) var(--space-md)', borderRadius: 'var(--radius-sm)', fontSize: 'var(--font-size-xs)', marginTop: 'var(--space-xs)' }}>
                    <div style={{ fontWeight: 700, color: 'var(--color-primary-chocolate)', marginBottom: '4px' }}>Technical Specifications</div>
                    {viewingProduct.specifications.material && <div><strong>Material:</strong> {viewingProduct.specifications.material}</div>}
                    {viewingProduct.specifications.dimensions && <div><strong>Dimensions:</strong> {viewingProduct.specifications.dimensions}</div>}
                    {viewingProduct.specifications.weight && <div><strong>Weight:</strong> {viewingProduct.specifications.weight}</div>}
                    {viewingProduct.specifications.capacity && <div><strong>Capacity:</strong> {viewingProduct.specifications.capacity}</div>}
                    {viewingProduct.specifications.laptopCompatibility && <div><strong>Laptop Fit:</strong> {viewingProduct.specifications.laptopCompatibility}</div>}
                    {viewingProduct.specifications.compartments && <div><strong>Compartments:</strong> {viewingProduct.specifications.compartments}</div>}
                    {viewingProduct.specifications.pockets && <div><strong>Pockets:</strong> {viewingProduct.specifications.pockets}</div>}
                    {viewingProduct.specifications.closureType && <div><strong>Closure:</strong> {viewingProduct.specifications.closureType}</div>}
                    {viewingProduct.specifications.strapType && <div><strong>Strap:</strong> {viewingProduct.specifications.strapType}</div>}
                    {viewingProduct.specifications.handleType && <div><strong>Handle:</strong> {viewingProduct.specifications.handleType}</div>}
                    {viewingProduct.specifications.waterResistance && <div><strong>Water Resistance:</strong> {viewingProduct.specifications.waterResistance}</div>}
                    {viewingProduct.specifications.suitableFor && <div><strong>Suitable For:</strong> {viewingProduct.specifications.suitableFor}</div>}
                    {viewingProduct.specifications.carryingStyle && <div><strong>Carrying Style:</strong> {viewingProduct.specifications.carryingStyle}</div>}
                    {(viewingProduct.specifications.additionalSpecifications || viewingProduct.specifications.additionalSpecs) && (
                      <div><strong>Additional:</strong> {viewingProduct.specifications.additionalSpecifications || viewingProduct.specifications.additionalSpecs}</div>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Variants table in preview */}
            <h4 style={{ fontFamily: 'var(--font-heading)', fontSize: 'var(--font-size-base)', marginBottom: 'var(--space-xs)' }}>
              Configured Variants ({viewingProduct.variants?.length || 0})
            </h4>
            <div className="admin-table-wrapper">
              <table className="admin-table" style={{ fontSize: 'var(--font-size-xs)' }}>
                <thead>
                  <tr>
                    <th>Colour</th>
                    <th>Style</th>
                    <th>SKU</th>
                    <th>Original Price</th>
                    <th>Discounted Price</th>
                    <th>Discount</th>
                    <th>Stock</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {viewingProduct.variants?.map((v) => {
                    const orig = v.originalPrice ?? v.comparePrice ?? v.price;
                    const disc = v.discountedPrice ?? v.price;
                    const pct = v.discountPercentage || calculateDiscountPercentage(orig, disc);
                    return (
                      <tr key={v.id}>
                        <td style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <span className="color-swatch" style={{ backgroundColor: v.colorCode }} />
                          <strong>{v.colorName}</strong>
                        </td>
                        <td>{v.styleName || 'Standard'}</td>
                        <td><code>{v.sku}</code></td>
                        <td style={{ textDecoration: pct > 0 ? 'line-through' : 'none', color: 'var(--color-text-muted)' }}>
                          {formatINR(orig)}
                        </td>
                        <td style={{ fontWeight: 'bold', color: 'var(--color-primary-chocolate)' }}>
                          {formatINR(disc)}
                        </td>
                        <td>
                          {pct > 0 ? (
                            <span className="discount-calc-badge" style={{ padding: '2px 6px', fontSize: '10px' }}>
                              {pct}% OFF
                            </span>
                          ) : '—'}
                        </td>
                        <td><strong>{v.stock} units</strong></td>
                        <td><StatusBadge status={v.status || 'active'} /></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </Modal>

      {/* Delete Confirmation */}
      <ConfirmDialog
        isOpen={!!deleteConfirmId}
        title="Delete Product?"
        description="Are you sure you want to delete this product? If historical customer orders reference this product's variants, deletion will be blocked to maintain audit fidelity."
        confirmLabel="Yes, Delete Product"
        cancelLabel="Cancel"
        onConfirm={handleDelete}
        onCancel={() => setDeleteConfirmId(null)}
      />
    </div>
  );
}
