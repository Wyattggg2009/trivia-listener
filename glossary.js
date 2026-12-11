// Fast concept answers for common school questions. Longer topics fall through to the encyclopedia.
const nasa = "https://science.nasa.gov/solar-system/planets/";
const usgs = "https://www.usgs.gov/special-topics/water-science-school/water-cycle";
const facts = [
  ["evaporation","A liquid changes into a gas at its surface.","Water evaporating from a lake becomes water vapor.",usgs,"USGS"],
  ["condensation","A gas changes into a liquid.","Water vapor condenses into tiny droplets when it cools.",usgs,"USGS"],
  ["precipitation","Water that falls from the atmosphere to Earth.","Rain, snow, sleet, and hail are examples.",usgs,"USGS"],
  ["water cycle","The continuous movement of water across Earth and through its atmosphere.","Evaporation, condensation, and precipitation are parts of the cycle.",usgs,"USGS"],
  ["osmosis","Water moves across a selectively permeable membrane.","In the simplest case it moves toward the side with more dissolved material.","Osmosis"],
  ["diffusion","Particles spread from higher concentration toward lower concentration.","The process depends on the particles' random motion.","Diffusion"],
  ["photosynthesis","Organisms use light to make sugars from carbon dioxide and water.","Plants release oxygen during this process.","Photosynthesis"],
  ["mitosis","One cell nucleus divides into two with the same chromosome set.","It helps organisms grow and replace cells.","Mitosis"],
  ["meiosis","A cell division process that halves the chromosome number.","It produces the cells that become eggs or sperm in animals.","Meiosis"],
  ["atom","The smallest unit of an element that keeps that element’s identity.","Atoms have a nucleus surrounded by electrons.","Atom"],
  ["molecule","Two or more atoms chemically bonded together.","One water molecule contains two hydrogen atoms and one oxygen atom.","Molecule"],
  ["element","A substance whose atoms all have the same number of protons.","Oxygen and gold are examples.","Chemical_element"],
  ["compound","A substance made of different elements chemically bonded in a fixed ratio.","Water is a compound; air is a mixture.","Chemical_compound"],
  ["kinetic energy","The energy an object has because it is moving.","In everyday mechanics, kinetic energy equals half the mass times speed squared.","Kinetic_energy"],
  ["potential energy","Stored energy due to an object's position or arrangement.","A raised object has gravitational potential energy.","Potential_energy"],
  ["inertia","The tendency of an object to resist changes in its motion.","More mass means more inertia.","Inertia"],
  ["density","Mass per unit of volume.","Divide mass by volume to calculate density.","Density"],
  ["gravity","An attraction associated with mass and energy.","Near Earth’s surface, gravity pulls objects toward the ground.","Gravity"],
  ["light year","The distance light travels in a year.","A light-year measures distance, not time.","Light-year"],
  ["asteroid","A small, mostly rocky or metallic body orbiting the Sun.","Many asteroids orbit between Mars and Jupiter.","Asteroid"],
  ["comet","An icy body that orbits the Sun.","A comet can develop a tail when it gets close enough to the Sun.","Comet"],
  ["solar eclipse","The Moon blocks some or all of the Sun as seen from Earth.","It happens when the Moon passes between Earth and the Sun.","Solar_eclipse"],
  ["lunar eclipse","Earth’s shadow falls on the Moon.","Earth passes between the Sun and the Moon.","Lunar_eclipse"],
  ["mean","Add the numbers and divide by how many numbers there are.","The mean of 2, 4, and 6 is 4.","Arithmetic_mean"],
  ["median","The middle value when numbers are sorted.","For an even number of values, average the two middle ones.","Median"],
  ["mode in statistics","The most frequently occurring value.","A set can have more than one mode.","Mode_(statistics)"],
  ["probability","A measure of how likely an event is.","A probability of zero means it cannot happen in the model; one means it is certain.","Probability"],
  ["hypotenuse","The side opposite the right angle in a right triangle.","It is the longest side of a right triangle.","Hypotenuse"],
  ["prime number","A whole number greater than one with exactly two positive factors.","Those factors are one and the number itself.","Prime_number"],
  ["metaphor","A figure of speech that describes one thing as another.","“Time is a thief” is a metaphor.","Metaphor"],
  ["simile","A comparison that often uses “like” or “as.”","“Quiet as a mouse” is a simile.","Simile"],
  ["alliteration","Repetition of a starting sound in nearby words.","“Peter Piper picked” repeats the P sound.","Alliteration"],
  ["onomatopoeia","A word that imitates a sound.","Examples include buzz, hiss, and clang.","Onomatopoeia"],
  ["irony","A contrast between what is expected, stated, or understood and what actually happens or is meant.","Sarcasm is one kind of verbal irony, not a synonym for every kind of irony.","Irony"],
  ["renaissance","A period of renewed interest in art and learning in Europe.","It began in Italy and spread across Europe at different times.","Renaissance"],
  ["industrial revolution","A shift toward machine-powered manufacturing.","It began in Britain in the eighteenth century and spread elsewhere.","Industrial_Revolution"],
  ["gilded age","A period of rapid U.S. industrial growth in the late nineteenth century.","Great wealth and major social and economic inequalities existed at the same time.","Gilded_Age"],
  ["continental drift","The idea that continents change position over long periods.","Plate tectonics explains how the plates carrying them move.","Continental_drift"],
  ["tectonic plate","A large piece of Earth's rigid outer layer.","Plates move slowly and interact at their boundaries.","Plate_tectonics"],
  ["inflation","A general rise in prices over time.","The same amount of money typically buys less as prices rise.","Inflation"],
  ["opportunity cost","The value of the best alternative you give up when you choose something.","Spending an hour studying might mean giving up an hour of paid work.","Opportunity_cost"],
  ["algorithm","A step-by-step method for solving a problem or completing a task.","A recipe is a familiar analogy.","Algorithm"],
  ["operating system","Software that manages a device’s hardware and runs apps.","ChromeOS, Windows, Android, and iOS are examples.","Operating_system"],
  ["ip address","A number that identifies a network interface.","Networks use IP addresses to route data to the right place.","IP_address"],
];
const definitions = new Map(facts.map(([name,text,detail,source,label])=>[name,{text,detail,label:label??"Wikipedia",url:source.startsWith("https://")?source:"https://en.wikipedia.org/wiki/"+source,term:false}]));
const planets = [
  [/^(?:which|what) planet (?:has|contains) (?:the )?great red spot$/, "Jupiter.", "The Great Red Spot is a giant storm."],
  [/^(?:which|what) planet (?:is|was) (?:known|famous) for (?:its )?rings$/, "Saturn.", "Other giant planets have rings too, but Saturn’s are the most conspicuous."],
  [/^(?:which|what) planet is (?:the )?(?:farthest|furthest) from (?:the )?sun$/, "Neptune.", "It is the eighth planet from the Sun."],
  [/^(?:which|what) planets? (?:have|has) no moons$/, "Mercury and Venus.", "These are the only two planets in our Solar System without moons."],
  [/^(?:which|what) planet rotates (?:on its side|sideways)$/, "Uranus.", "Its axis is tilted close to sideways compared with its orbital plane."],
];
export function fastTopicAnswer(key) {
  const name = key.match(/^(?:define|tell me about|what (?:is|are)) (?:a |an |the )?(.+)$/)?.[1];
  if(name&&definitions.has(name))return definitions.get(name);
  for(const [pattern,text,detail] of planets)if(pattern.test(key))return {text,detail,label:"NASA",url:nasa,term:text.includes(" and ")?false:text};
  return null;
}
