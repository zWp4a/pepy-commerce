-- Colecciones: cada producto puede pertenecer a una (Pasión, Amatista...).
--
-- La lista de colecciones, con su tipografía y su color, está en
-- src/shared/collections.ts; acá solo se guarda el slug. Null = sin colección.
--
-- Los UPDATE reparten las prendas de muestra para que la idea se vea en el
-- sitio. Son provisorios: se cambian desde el panel, producto por producto.

ALTER TABLE products ADD COLUMN collection text;

UPDATE products SET collection = 'pasion'     WHERE slug = 'kit-esencial';
UPDATE products SET collection = 'amatista'   WHERE slug = 'corpino-serena';
UPDATE products SET collection = 'medianoche' WHERE slug = 'conjunto-azul-noche';
UPDATE products SET collection = 'perla'      WHERE slug IN ('body-alma', 'pijama-champagne');
