// Compact offline coverage with a short answer and a separate optional explanation.
const entries = [
  [/^(?:what is|define) (?:a |the )?quasar$/, "A very bright active galaxy nucleus.", "Quasar", "A supermassive black hole feeds on surrounding matter, which releases the light we see."],
  [/^what is (?:the )?(?:largest|biggest) organ (?:in|of) (?:the )?(?:human|your) body$/, "The skin.", "Skin", "The skin protects the body and helps regulate temperature.", "skin"],
  [/^what is (?:the )?(?:largest|biggest) internal organ(?: in (?:the )?human body)?$/, "The liver.", "Liver", "Unlike skin, the liver is internal. It processes nutrients and produces bile.", "liver"],
  [/^what is (?:the )?(?:largest|biggest) (?:country|nation) (?:in the world )?by (?:land area|area|size)$/, "Russia.", "List_of_countries_and_dependencies_by_area", "This ranking is by area, not population.", "Russia"],
  [/^what is (?:the )?(?:largest|biggest) desert(?: on earth| in the world)?$/, "The Antarctic Desert.", "Antarctic_desert", "Deserts are defined by low precipitation, not heat. The Sahara is the largest hot desert.", "Antarctic Desert"],
  [/^what is (?:the )?(?:largest|biggest) hot desert(?: on earth| in the world)?$/, "The Sahara.", "Sahara", "Antarctica is larger, but the Sahara is the largest hot desert.", "Sahara"],
  [/^(?:how many (?:hearts does an octopus have|hearts do octopuses have)|what is the number of hearts in an octopus)$/, "Three.", "Octopus", "Two pump blood to the gills; the third sends blood to the rest of the body.", "three"],
  [/^(?:what|which) (?:gas|element) (?:makes up most of|is most abundant in) (?:the |earth s )?(?:earth s )?atmosphere$/, "Nitrogen.", "Atmosphere_of_Earth", "Nitrogen makes up about 78% of dry air by volume.", "nitrogen"],
  [/^what (?:is|was) the first element on the periodic table$/, "Hydrogen.", "Hydrogen", "Its atomic number is 1, which means a hydrogen nucleus has one proton.", "hydrogen"],
  [/^what (?:is|was) the first artificial satellite(?: in orbit)?$/, "Sputnik 1.", "Sputnik_1", "The Soviet Union launched it in 1957.", "Sputnik 1"],
  [/^who (?:was the first (?:person|human) in space|first travelled to space|first traveled to space)$/, "Yuri Gagarin.", "Yuri_Gagarin", "He orbited Earth in Vostok 1 in 1961.", "Yuri Gagarin"],
  [/^what (?:is|was) (?:the )?name of (?:our|the earth s|earth s) galaxy$/, "The Milky Way.", "Milky_Way", "Our Solar System is within this galaxy.", "Milky Way"],
  [/^what (?:is|was) the name of the (?:moon landing mission|mission that first landed humans on the moon)$/, "Apollo 11.", "Apollo_11", "Neil Armstrong and Buzz Aldrin landed on the Moon while Michael Collins orbited above.", "Apollo 11"],
  [/^who (?:wrote|authored) (?:the )?odyssey$/, "Homer.", "Odyssey", "The ancient Greek epic is traditionally attributed to Homer.", "Homer"],
  [/^who (?:wrote|authored) animal farm$/, "George Orwell.", "Animal_Farm", "He also wrote Nineteen Eighty-Four.", "George Orwell"],
  [/^who (?:wrote|authored) the giver$/, "Lois Lowry.", "The_Giver", "The novel won the Newbery Medal in 1994.", "Lois Lowry"],
  [/^who (?:wrote|authored) the great gatsby$/, "F. Scott Fitzgerald.", "The_Great_Gatsby", "The novel was first published in 1925.", "F. Scott Fitzgerald"],
  [/^who painted (?:the )?persistence of memory$/, "Salvador Dalí.", "The_Persistence_of_Memory", "The painting is famous for its melting clocks.", "Salvador Dalí"],
  [/^who (?:wrote|composed) (?:the )?four seasons$/, "Antonio Vivaldi.", "The_Four_Seasons_(Vivaldi)", "The work is a set of four violin concertos.", "Antonio Vivaldi"],
  [/^what (?:is|was) the (?:first|smallest) (?:positive )?(?:whole number|integer) that is prime$/, "Two.", "Prime_number", "Two is the only even prime number.", "two"],
  [/^how many sides (?:does (?:a |the )?dodecagon have|are in (?:a |the )?dodecagon)$/, "Twelve.", "Dodecagon", "A regular dodecagon has twelve equal sides.", "twelve"],
  [/^how many (?:degrees are in|degrees in) a right angle$/, "90 degrees.", "Right_angle", "A right angle is a quarter of a full turn.", "90"],
];
export function extraFact(question) {
  for (const [pattern, text, article, detail, term] of entries) {
    if (pattern.test(question)) return {
      text, detail, term: term ?? false, label: "Wikipedia", url: "https://en.wikipedia.org/wiki/" + encodeURIComponent(article),
    };
  }
  return null;
}
