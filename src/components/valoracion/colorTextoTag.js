// Color de texto para el estado de valoración (estadoValoracionTag().color).
// Sobre card, el rojo de estado se lee con --red-text; bordes y puntos siguen usando el color del tag.
export const colorTextoTag = (color) => (color === 'var(--red)' ? 'var(--red-text)' : color);

export default colorTextoTag;
