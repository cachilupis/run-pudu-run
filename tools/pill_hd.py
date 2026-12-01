# La píldora de los botones se usa a 4x (576x252) para que el 9-slice no se pixele en pantallas de alta densidad.
# Se conserva el diseño original (trazo de pincel café dorado): es el PNG original ampliado con Lanczos + enfoque suave.
from PIL import Image, ImageFilter
src = Image.open('pill_original.png').convert('RGBA')        # 144x63, el diseño original
big = src.resize((576, 252), Image.LANCZOS).filter(ImageFilter.UnsharpMask(radius=2, percent=60, threshold=2))
big.save('../assets/pill.png', optimize=True)
