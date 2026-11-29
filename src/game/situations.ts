import { decisionFor, MEASURES } from "./measures";
import type { MeasureId, Situation } from "./types";

const option = (id: string, text: string, measures: MeasureId[]) => decisionFor(id, text, measures, MEASURES);

export const SEASON: Situation[] = [
  {
    id: "vorera",
    placeId: "sant-joan",
    title: "una vorera per a tothom",
    context: "és estiu. les terrasses, els arbres i els bancs ocupen tanta vorera que en cadira de rodes o amb caminador no s'hi passa. els bars diuen que sense terrassa no els surten els números.",
    raisedBy: ["jordi"],
    involved: ["jordi", "karim", "roser", "montse"],
    timeOfDay: "day",
    options: [
      option("vorera-1", "reduir les terrasses per deixar un pas lliure d'1,8 m", ["terrace_setback"]),
      option("vorera-2", "reordenar terrasses i mobiliari sense treure gaire espai", ["terrace_reorder"]),
      option("vorera-3", "marcar un itinerari accessible alternatiu pels carrers del costat", ["accessible_route"]),
    ],
  },
  {
    id: "aire",
    placeId: "carrer-major",
    title: "aire net o llibertat de circulació?",
    context: "la contaminació al centre supera els nivells recomanats, sobretot en hores punta. es planteja limitar l'entrada de cotxes, però molta gent depèn del vehicle per treballar o per moure's.",
    raisedBy: ["carme"],
    involved: ["carme", "toni", "karim", "roser"],
    timeOfDay: "day",
    options: [
      option("aire-1", "restringir l'entrada de cotxes al centre", ["low_emission_zone"]),
      option("aire-2", "renovar la flota municipal i els busos, sense restringir els cotxes", ["clean_fleet"]),
      option("aire-3", "cobrar per entrar al centre en hores punta", ["congestion_charge"]),
    ],
  },
  {
    id: "gossos",
    placeId: "camps-elisis",
    title: "gossos deslligats al parc",
    context: "cada matí i cada vespre el parc s'omple de gossos que corren deslligats. els propietaris volen un lloc on puguin córrer; famílies amb criatures i gent gran diuen que no s'hi senten tranquils.",
    raisedBy: ["carme", "roser"],
    involved: ["nuria", "carme", "roser", "laia"],
    timeOfDay: "day",
    options: [
      option("gossos-1", "gossos lligats a tots els parcs", ["dogs_leashed"]),
      option("gossos-2", "una gran zona tancada només per a gossos", ["dog_area"]),
      option("gossos-3", "gossos deslligats només a primera hora i al vespre", ["dog_hours"]),
    ],
  },
  {
    id: "barri",
    placeId: "maria-rubies",
    title: "el barri ha canviat",
    context: "a la plaça hi conviuen gent gran que hi ve a seure, criatures que hi juguen i colles d'adolescents de l'institut del costat. cada grup diu que els altres ocupen massa espai.",
    raisedBy: ["roser"],
    involved: ["pol", "roser", "carme", "montse"],
    timeOfDay: "day",
    options: [
      option("barri-1", "una zona infantil tancada", ["kids_zone"]),
      option("barri-2", "una zona per als joves, amb skate i lloc per trobar-se", ["skate_zone"]),
      option("barri-3", "redissenyar la plaça amb espais per a cada edat, connectats entre ells", ["square_redesign"]),
    ],
  },
  {
    id: "exams",
    placeId: "eps-cappont",
    title: "estudiar fins tard",
    context: "és època d'exàmens i la biblioteca del campus tanca a les nou. molts estudiants es queden a la plaça amb el portàtil fins tard, i després tornen a peu pel camí fosc del riu.",
    raisedBy: ["maria"],
    involved: ["maria", "joel", "laia", "pol"],
    timeOfDay: "night",
    options: [
      option("exams-1", "biblioteca oberta fins a les 2 mentre duren els exàmens", ["study_late"]),
      option("exams-2", "bancs i llum a la plaça perquè s'hi pugui estudiar", ["benches", "lighting"]),
      option("exams-3", "tancar la plaça del campus a la nit", ["campus_closed_night"]),
    ],
  },
  {
    id: "vins",
    placeId: "ricard-vinyes",
    title: "queixes creuades",
    context: "un grup de veïns es queixa d'un local de la plaça que fa festes fins tard. el propietari diu que compleix les normes, que dona vida al barri i que les queixes són de quatre persones.",
    raisedBy: ["maria"],
    involved: ["maria", "joel", "karim", "laia"],
    timeOfDay: "night",
    options: [
      option("vins-1", "més controls de soroll i sancions més dures", ["strict_controls"]),
      option("vins-2", "una mediació entre els veïns, el local i l'ajuntament", ["mediation"]),
      option("vins-3", "un període de prova amb compromisos i seguiment", ["trial_period"]),
    ],
  },
];

/** Handcrafted situations that open a later round, keyed by round; the generator writes the rest of it. */
export const ROUND_OPENERS: Record<number, Situation> = {
  2: {
    id: "gats",
    placeId: "boters",
    title: "els gats del solar: qui se n'encarrega?",
    context: "una colònia de gats ha crescut al solar del carrer de boters. alguns veïns els alimenten; altres es queixen de brutícia, de baralles de nit i de males olors. l'ajuntament ha d'intervenir.",
    raisedBy: ["montse", "dolors"],
    involved: ["dolors", "montse", "nuria", "roser"],
    timeOfDay: "day",
    options: [
      option("gats-1", "retirar els gats i traslladar-los", ["cats_removed"]),
      option("gats-2", "controlar la colònia amb captura, esterilització i retorn", ["cats_cer"]),
      option("gats-3", "que se n'encarreguin els voluntaris, sense cost per a l'ajuntament", ["cats_volunteers"]),
    ],
  },
  3: {
    id: "solar",
    placeId: "boters",
    title: "què fem amb el solar?",
    context: "fa anys que el solar de boters és formigó buit darrere unes pilones. mentre no s'hi construeixen habitatges, l'ajuntament li vol donar un ús.",
    raisedBy: ["roser"],
    involved: ["nuria", "roser", "pol", "montse"],
    timeOfDay: "day",
    options: [
      option("solar-1", "horts urbans amb l'associació de veïns", ["lot_garden"]),
      option("solar-2", "un parc tancat per a gossos", ["lot_dog_park"]),
      option("solar-3", "un espai per a joves, amb bancs, una taula de ping-pong i una cistella", ["lot_youth_space"]),
    ],
  },
};
