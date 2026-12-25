// Páginas y datos del panel. tools/publicar.mjs arma panel.gen.mjs en cada publicación.
import { servir } from '../../compartido/archivos.mjs';
import archivos from '../../compartido/panel.gen.mjs';

export const onRequestGet = ({ request }) => servir(request, archivos);
export const onRequestHead = onRequestGet;
