// Selecciones nacionales para la Eurocopa y el Mundial. code = código de bandera (assets/flags/<code>.svg, flagcdn.com).
// ⚠ rating (50-92) y confederación son ESTIMACIONES AJUSTABLES mías, no el ranking FIFA. Los jugadores siempre se inventan.
function n(code, name, rating) { return { code, name, rating }; }

export const UEFA = [
  n('fr', 'Francia', 90), n('es', 'España', 90), n('gb-eng', 'Inglaterra', 88), n('pt', 'Portugal', 86), n('de', 'Alemania', 85), n('nl', 'Países Bajos', 84),
  n('it', 'Italia', 82), n('be', 'Bélgica', 80), n('hr', 'Croacia', 78), n('dk', 'Dinamarca', 75), n('ch', 'Suiza', 75), n('at', 'Austria', 74),
  n('tr', 'Turquía', 74), n('no', 'Noruega', 73), n('ua', 'Ucrania', 72), n('rs', 'Serbia', 71), n('pl', 'Polonia', 70), n('cz', 'Chequia', 70),
  n('hu', 'Hungría', 70), n('se', 'Suecia', 70), n('gb-sct', 'Escocia', 68), n('ro', 'Rumanía', 67), n('gr', 'Grecia', 66), n('sk', 'Eslovaquia', 65),
  n('si', 'Eslovenia', 64), n('gb-wls', 'Gales', 64), n('al', 'Albania', 63), n('ge', 'Georgia', 62), n('ie', 'Irlanda', 62), n('ba', 'Bosnia', 62),
  n('fi', 'Finlandia', 60), n('is', 'Islandia', 60), n('il', 'Israel', 58), n('me', 'Montenegro', 58), n('mk', 'Macedonia del Norte', 58), n('bg', 'Bulgaria', 57),
];
export const CONMEBOL = [
  n('ar', 'Argentina', 91), n('br', 'Brasil', 89), n('uy', 'Uruguay', 82), n('co', 'Colombia', 80), n('ec', 'Ecuador', 76), n('py', 'Paraguay', 70),
  n('cl', 'Chile', 66), n('pe', 'Perú', 64), n('ve', 'Venezuela', 62), n('bo', 'Bolivia', 58),
];
export const CONCACAF = [
  n('us', 'Estados Unidos', 76), n('mx', 'México', 76), n('ca', 'Canadá', 70), n('pa', 'Panamá', 66), n('cr', 'Costa Rica', 64), n('jm', 'Jamaica', 62),
  n('hn', 'Honduras', 58), n('ht', 'Haití', 54),
];
export const AFC = [
  n('jp', 'Japón', 80), n('kr', 'Corea del Sur', 76), n('ir', 'Irán', 74), n('au', 'Australia', 72), n('sa', 'Arabia Saudí', 66), n('uz', 'Uzbekistán', 64),
  n('qa', 'Catar', 62), n('jo', 'Jordania', 62), n('iq', 'Irak', 60), n('ae', 'Emiratos Árabes', 58), n('cn', 'China', 56),
];
export const CAF = [
  n('ma', 'Marruecos', 80), n('sn', 'Senegal', 77), n('eg', 'Egipto', 70), n('ng', 'Nigeria', 70), n('ci', 'Costa de Marfil', 70), n('dz', 'Argelia', 68),
  n('cm', 'Camerún', 66), n('tn', 'Túnez', 66), n('gh', 'Ghana', 66), n('za', 'Sudáfrica', 62), n('ml', 'Mali', 62), n('cv', 'Cabo Verde', 58), n('bf', 'Burkina Faso', 58),
];
export const OFC = [n('nz', 'Nueva Zelanda', 60), n('fj', 'Fiyi', 48)];

export const ALL_NATIONS = [...UEFA, ...CONMEBOL, ...CONCACAF, ...AFC, ...CAF, ...OFC];
export const nationByCode = (code) => ALL_NATIONS.find((x) => x.code === code);
export const flagUrl = (code) => `assets/flags/${code}.svg`;
