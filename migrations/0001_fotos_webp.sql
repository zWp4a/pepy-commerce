-- Fotos de muestra en WebP, y cada producto con su propia foto.
--
-- Hasta acá las fotos de muestra eran PNG de ~2 MB y la home pesaba 16,7 MB.
-- Además, Body Alma y Gift Card mostraban el collage entero de las seis
-- prendas; ahora cada uno apunta al recorte de su celda.
--
-- Solo toca claves `placeholder/`: las fotos subidas desde el panel (R2) no cambian.

UPDATE product_images
SET r2_key = 'placeholder/products/body-alma-1.webp'
WHERE r2_key = 'placeholder/placeholder-producto.png'
  AND product_id IN (SELECT id FROM products WHERE slug = 'body-alma');

UPDATE product_images
SET r2_key = 'placeholder/products/gift-card-pepy-1.webp'
WHERE r2_key = 'placeholder/placeholder-producto.png'
  AND product_id IN (SELECT id FROM products WHERE slug = 'gift-card-pepy');

UPDATE product_images
SET r2_key = replace(r2_key, '.png', '.webp')
WHERE r2_key LIKE 'placeholder/%.png';
