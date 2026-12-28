import React, { useState } from 'react';
import { Link } from 'react-router-dom';

const FALLBACK_CATEGORY_IMAGE =
  'data:image/svg+xml;charset=UTF-8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%22400%22%20height%3D%22400%22%20viewBox%3D%220%200%20400%20400%22%3E%3Crect%20fill%3D%22%23F7F3EE%22%20width%3D%22400%22%20height%3D%22400%22%2F%3E%3Ccircle%20cx%3D%22200%22%20cy%3D%22180%22%20r%3D%2270%22%20fill%3D%22%23EFE4DC%22%2F%3E%3Ctext%20x%3D%22200%22%20y%3D%22300%22%20font-family%3D%22sans-serif%22%20font-size%3D%2218%22%20font-weight%3D%22bold%22%20fill%3D%22%233B241A%22%20text-anchor%3D%22middle%22%3EKILLEON%3C%2Ftext%3E%3C%2Fsvg%3E';

export default function CategoryCard({ category }) {
  const [imgSrc, setImgSrc] = useState(category.imageUrl || FALLBACK_CATEGORY_IMAGE);

  if (!category) return null;

  return (
    <Link
      to={`/categories/${category.slug}`}
      className="category-card"
      id={`cat-card-${category.slug}`}
    >
      <div className="category-card-image-wrap">
        <img
          src={imgSrc}
          alt={category.name}
          className="category-card-image"
          loading="lazy"
          onError={() => setImgSrc(FALLBACK_CATEGORY_IMAGE)}
        />
      </div>
      <div className="category-card-body">
        <h3 className="category-card-title">{category.name}</h3>
        <p className="category-card-count">
          {category.itemCount || 3}+ Styles
        </p>
      </div>
    </Link>
  );
}
