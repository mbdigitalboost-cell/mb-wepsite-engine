/* [belmonta] İlanların İngilizce özetleri. Fiyat YOKTUR. Anahtar = ilan slug'ı.
   Özellik ve ölçüler ilan verisindeki Türkçe kayıtla birebir tutarlıdır. */

export interface ListingEn {
  title: string;
  tag: string;
  specs: readonly string[];
  intro: string;
  highlights: readonly string[];
}

export const LISTINGS_EN: Readonly<Record<string, ListingEn>> = {
  "mamurbaba-dogal-tas-villa": {
    title: "Detached Villa Clad in Natural Stone",
    tag: "Natural Stone",
    specs: ["6+2", "800 m² plot", "350 m² enclosed", "Basement", "2-car closed garage"],
    intro:
      "A fully detached 6+2 villa in Mamurbaba with 350 m² of enclosed space on an 800 m² plot. The facades are clad entirely in silver travertine. It has a basement, a two-car closed garage, and a pool shower and WC in the garden, plus underfloor heating, central air conditioning and a full smart-home system.",
    highlights: ["Fully detached", "Silver travertine facade", "Private pool", "Basement", "Underfloor heating", "Full smart-home automation"],
  },
  "pasalimani-deniz-manzarali-villa": {
    title: "Four-Storey Sea-View Villa",
    tag: "Sea View",
    specs: ["7+2", "360 m² plot", "540 m² enclosed", "4 floors", "Private pool"],
    intro:
      "A four-storey 7+2 villa in Paşalimanı with 540 m² of enclosed space on a 360 m² plot. Wide terraces face the sunset and the bedrooms have sea views, with a private pool, making it a spacious home for large families.",
    highlights: ["Sea and sunset views", "Private pool", "Wide terraces", "Four floors", "Dressing room"],
  },
  "alacati-gobene-modern-villa": {
    title: "Modern Villa in Göbene",
    tag: "Modern Villa",
    specs: ["4+1", "3 bathrooms", "Private pool", "700 m to Ilıca beach"],
    intro:
      "A 4+1 villa with three bathrooms in Alaçatı Göbene, in the Mamurbaba area, 700 metres from Ilıca beach with easy access between Ağaçlı Yol and Medicana. Imported porcelain and Grohe fittings, Rehau underfloor heating, ceiling-type air conditioning in every room, a fireplace, a smart-home system and a Siemens built-in appliance set.",
    highlights: ["Private pool", "700 m to Ilıca beach", "Grohe fittings", "Rehau underfloor heating", "Smart home", "Siemens appliances"],
  },
  "alacati-koyici-tripleks-villa": {
    title: "Triplex Ultra-Luxury Villa in the Old Town",
    tag: "Triplex",
    specs: ["6+2 triplex", "300 m² plot", "240 m² enclosed", "Private pool"],
    intro:
      "A 6+2 triplex ultra-luxury villa in Alaçatı Köyiçi with 240 m² enclosed on a 300 m² plot. It has a garden with a pool, generous living areas and modern interiors, in the heart of Alaçatı within walking distance of the village streets.",
    highlights: ["Triplex layout", "Private pool", "Garden", "Walking distance to the old town"],
  },
  "dalyan-deniz-manzarali-villa": {
    title: "Villa with Full Sea Views",
    tag: "Sea View",
    specs: ["5+1", "790 m² plot", "280 m² net", "Private pool"],
    intro:
      "A villa with full sea views in Çeşme Dalyan, with 280 m² net on a 790 m² plot. Five bedrooms, each with an en-suite bathroom, a spacious living room and an open-plan kitchen, plus a pool, underfloor heating, VRF air conditioning, a camera security system, closed parking and smart-home automation.",
    highlights: ["Full sea view", "Private pool", "En-suite bathrooms in all rooms", "Underfloor heating", "VRF air conditioning", "Security cameras"],
  },
  "cift-cepheli-ultra-luks-villa": {
    title: "Double-Fronted Ultra-Luxury Villa",
    tag: "Ultra Luxury",
    specs: ["4+1", "680 m² plot", "280 m² net", "Private pool", "Mortgage-eligible"],
    intro:
      "A fully detached 4+1 ultra-luxury villa on a 680 m² plot, with 350 m² gross and 280 m² net. Its double-fronted design lets in light all day. It has a bright living room, an open-plan kitchen, a master bedroom with a dressing room and four bathrooms, plus VRF air conditioning, underfloor heating, smart-home automation and closed parking. Suitable for a mortgage.",
    highlights: ["Private pool", "Double-fronted", "Fully detached", "Dressing room", "Smart home", "Mortgage-eligible"],
  },
  "alacati-hacimemis-tas-villa": {
    title: "Detached Stone Villa",
    tag: "Stone Villa",
    specs: ["4+1 duplex", "485 m² plot", "160 m² footprint", "40 m² pool", "Fireplace"],
    intro:
      "A fully detached stone villa in Alaçatı Hacımemiş with a 40 m² private pool and a 160 m² footprint on a 485 m² plot. It has a living room with a fireplace, a fully equipped kitchen and a pergola terrace — a duplex example of Alaçatı stone architecture, with 250 m² of landscaped garden. Suitable for a mortgage.",
    highlights: ["Fireplace", "Jacuzzi bathroom", "250 m² landscaping", "Alarm system", "Central music system", "Mortgage-eligible"],
  },
  "alacati-koyici-ultra-luks-villa": {
    title: "Ultra-Luxury Villa in the Old Town",
    tag: "Ultra Luxury",
    specs: ["5+1", "160 m² net", "480 m² outdoor area", "Private pool", "Separate 2+1 flat"],
    intro:
      "An ultra-luxury villa with a private pool in Alaçatı Köyiçi, with 480 m² of outdoor space. The 160 m² net 5+1 main house comes with a separate 2+1 flat with its own entrance that can be let separately. Brand new and ready to move in, with a separate title deed and suitable for a mortgage.",
    highlights: ["Private pool", "Separate 2+1 with own entrance", "Five bathrooms", "Underfloor heating", "Separate title deed", "Mortgage-eligible"],
  },
  "ciftlikkoy-deniz-manzarali-villa": {
    title: "Villa with Full Sea Views",
    tag: "Sea View",
    specs: ["4+2", "180 m² net", "30 m² pool", "Smart home", "5 min to marina"],
    intro:
      "A 4+2 villa in Çeşme Çiftlikköy with sea views from every room: 180 m² net on a 250 m² plot, a 30 m² pool, four bathrooms and two living rooms. Smart-home system, underfloor heating, heat pump, ducted air conditioning and Siemens appliances. Five minutes from the marina.",
    highlights: ["Sea view from every room", "Smart home", "Underfloor heating", "Heat pump", "Siemens appliances", "5 minutes to the marina"],
  },
  "dalyan-ultra-luks-villa": {
    title: "Ultra-Luxury Villa in Dalyan",
    tag: "Fully Detached",
    specs: ["5+1", "600 m² plot", "300 m² net", "Private pool", "Sauna"],
    intro:
      "A fully detached 5+1 ultra-luxury villa in Çeşme Dalyan with 300 m² net on a 600 m² plot. With a private pool, sauna, closed garage and landscaped garden, it is a modern mansion suited to year-round use.",
    highlights: ["Private pool", "Sauna", "Master bathroom", "Closed garage", "Landscaped garden", "Year-round use"],
  },
  "alacati-port-invictus-loft": {
    title: "Invictus Residence Loft",
    tag: "Furnished Loft",
    specs: ["1+1 loft", "55 m² net", "Sea and marina view", "Large terrace", "Furnished"],
    intro:
      "A furnished 1+1 loft at Port Alaçatı's Invictus Residence with full sea and marina views, 55 m² net and 65 m² gross. Loft architecture, a large terrace and balcony, an open-plan kitchen, underfloor heating and air conditioning, in a 24-hour security community opposite the marina, five minutes from the village.",
    highlights: ["Loft architecture", "Sea and marina views", "Large terrace", "Furnished handover", "24-hour security"],
  },
  "mamurbaba-mustakil-villa": {
    title: "Fully Detached Double-Fronted Villa",
    tag: "Double-Fronted",
    specs: ["5+1", "800 m² plot", "350 m² net", "45 m² private pool", "Smart home"],
    intro:
      "A double-fronted 5+1 fully detached villa in Çeşme Mamurbaba, with 350 m² net on an 800 m² plot and a 45 m² private pool. VRF air conditioning, underfloor heating, a smart-home system and an artesian well; a living room with a fireplace and loft ceiling, an open-plan kitchen, en-suite bedrooms and a dressing room.",
    highlights: ["VRF air conditioning", "Underfloor heating", "Smart home", "Artesian water", "Fireplace", "Double-fronted"],
  },
  "mamurbaba-malikane": {
    title: "Mamurbaba Manor House",
    tag: "Manor",
    specs: ["4 bedrooms, 5 bathrooms", "880 m² parcel", "225 m² net", "Chlorine-free pool", "Gaggenau kitchen"],
    intro:
      "An ultra-luxury manor house in Çeşme Mamurbaba with 225 m² net on an 880 m² parcel, four bedrooms, five bathrooms and a 15 m² outbuilding. Equipped with Gaggenau appliances, Samsung VRF, Rehau underfloor heating, a JC Bordelet fireplace and Alumil Ghost frames, plus an ozone-and-salt (chlorine-free) pool, double water filtration and a landscaped inner courtyard.",
    highlights: ["Gaggenau appliances", "Samsung VRF", "Rehau underfloor heating", "Chlorine-free pool", "Two water filters", "Landscaped courtyard"],
  },
  "alacati-butik-otel": {
    title: "Boutique Hotel — Turnkey Business",
    tag: "Commercial",
    specs: ["15 rooms", "450 m² enclosed", "660 m² outdoor", "60 m² pool", "Commercially licensed"],
    intro:
      "A commercially licensed, turnkey boutique hotel in Alaçatı Hacımemiş: 15 rooms of about 20 m² each over two floors, 450 m² enclosed, 660 m² of outdoor space, a 60 m² pool and a 45 m² restaurant. With a professional kitchen, a private bar, a 60 kW generator, an artesian well and water treatment, it can be taken over and opened in the same season. Separate title deed and suitable for a mortgage.",
    highlights: ["Commercially licensed", "15 rooms", "Professional kitchen", "60 kW generator", "Artesian well", "Separate title deed"],
  },
  "jardin-eden-sifne-villa": {
    title: "Jardin Eden Ultra-Luxury Villa",
    tag: "Award-Winning Project",
    specs: ["4+1 plus 1+1 annex", "915 m² plot", "220 m² net", "Private beach for residents", "Sea view"],
    intro:
      "A 4+1 ultra-luxury villa with 220 m² net on a 915 m² plot in Şifne's Jardin Eden community, with a 1+1 annex, in a Sign of the City Award-winning project. Private pool, sea views, a fireplace, underfloor heating and a barbecue area; 24-hour security and use of the community's private beach, tennis court and gym.",
    highlights: ["Private pool", "Sea view", "1+1 annex", "24-hour security", "Private beach", "Tennis and gym"],
  },
  "mamurbaba-luks-villa-projesi": {
    title: "Mamurbaba Ultra Luxury Villa",
    tag: "Project",
    specs: ["4+1 / 5+1", "1,000 m² plot per villa", "Roof terrace", "Glass lift", "Scavolini kitchen"],
    intro:
      "A detached luxury villa project in Çeşme Mamurbaba where each villa stands on its own 1,000 m² plot, in 4+1 and 5+1 options. Private pool, roof terrace, panoramic glass facade and sea views; glass lift, Gaggenau appliances, Scavolini kitchen, wine cabinet and Villeroy & Boch bathroom fittings, delivered with landscaping and facade lighting.",
    highlights: ["Private pool", "Roof terrace", "Panoramic glass facade", "Glass lift", "Gaggenau appliances", "Wine cabinet"],
  },
  "jardin-eden-sifne-3-1-villa": {
    title: "Jardin Eden Villa with Full Sea Views",
    tag: "Award-Winning Project",
    specs: ["3+1", "720 m² plot", "220 m² net", "Private pool", "Full sea view"],
    intro:
      "A fully detached 3+1 villa in the Jardin Eden community in Şifne, with 220 m² net on a 720 m² plot. The project received an international \"Best Detached Housing Project\" award, and the villa sits in the front row facing the sea. All three bedrooms have en-suite bathrooms. It has a private pool, a large terrace, a landscaped garden with a barbecue area, a private garage and a separate outbuilding with a 1+1 living space with its own bathroom. The community has 24-hour security, a private beach 750 m away, a tennis court, a basketball court and a gym. Alaçatı town centre and Ilıca beach are 5 km away.",
    highlights: ["Fully detached", "Full sea view", "Private pool", "Three en-suite bedrooms", "Private garage", "1+1 outbuilding", "24-hour security", "Private beach 750 m away", "Tennis court and gym"],
  },
  "dalyan-terasli-deniz-manzarali-villa": {
    title: "Terraced Villa with Full Sea Views",
    tag: "Sea View",
    specs: ["6+2", "730 m² plot", "380 m² net", "190 m² terrace", "Private pool"],
    intro:
      "A 6+2 villa with full sea views in Çeşme Dalyan, with 380 m² net on a 730 m² plot. A 190 m² terrace opens the home to both the sea and the pool. Every room has an en-suite bathroom, and the villa has underfloor heating, central air conditioning and smart-home automation.",
    highlights: ["Full sea view", "190 m² terrace", "Private pool", "En-suite bathrooms in all rooms", "Underfloor heating", "Central air conditioning", "Smart-home automation"],
  },
  "pasalimani-ikiz-triplex-villa": {
    title: "Twin Triplex Villas with Sea Views",
    tag: "Twin Villas",
    specs: ["5+2 triplex", "300 m² enclosed", "360 and 460 m² plots", "Full sea view", "Private pool"],
    intro:
      "A pair of twin villas in Paşalimanı with full sea views. Each has 300 m² enclosed space in a 5+2 triplex layout. The right-hand villa stands on a 460 m² plot and the left-hand one on 360 m². Wide glass-balustraded terraces and garden seating areas face the sunset, and each villa has a pool, a high-ceilinged living room and a glass-balustrade staircase linking the three floors. Please contact us for the differences between the two villas.",
    highlights: ["Twin villas", "5+2 triplex", "Full sea view", "Sunset view", "Private pool", "Wide terraces", "Landscaped garden"],
  },
  "mamurbaba-ultra-luks-mustakil-villa": {
    title: "Ultra-Luxury Detached Villa in Mamurbaba",
    tag: "Ultra Luxury",
    specs: ["4 rooms · 5 bathrooms", "880 m² plot share", "Private pool", "Technical room", "Outbuilding"],
    intro:
      "An ultra-luxury detached villa in Mamurbaba on an 880 m² plot share. It has four rooms, five bathrooms and a technical room, plus a separate room and bathroom in the outbuilding. Modern architecture in white and timber tones, deep roof overhangs, a high-ceilinged living room with a glass facade, a staircase with floating-looking treads and a garden with a long pool.",
    highlights: ["Ultra luxury", "Private pool", "4 rooms, 5 bathrooms", "Technical room", "Separate outbuilding", "High-ceilinged living room", "Landscaped garden"],
  },
  "alacati-koyici-mustakil-havuzlu-villa": {
    title: "Detached Villa with Pool in the Old Town",
    tag: "Detached",
    specs: ["5+1", "300 m² plot", "En-suite in every room", "Private pool", "2-car closed parking"],
    intro:
      "A single detached 5+1 villa on a 300 m² plot in Alaçatı Köyiçi. A stone-walled garden, a pool and red-shuttered Alaçatı architecture place it close to the village streets. Every room has an en-suite bathroom and there is closed parking for two cars.",
    highlights: ["Single detached", "Alaçatı old town", "Private pool", "5+1 rooms", "En-suite bathrooms in all rooms", "2-car closed parking"],
  },
  "alacati-koyici-ticari-imarli-kose-villa": {
    title: "Corner Villa with Commercial Zoning",
    tag: "Commercial Zoning",
    specs: ["4+1", "370 m² plot", "Corner plot", "Commercial zoning", "Single detached"],
    intro:
      "A single detached 4+1 villa on a corner plot of 370 m² in Alaçatı old town. The green space in front is part of the usable area. Its commercial zoning allows it to be considered for residential as well as commercial use. Stone-walled interiors, en-suite bedrooms and a garden with a pool give a characterful property in the centre of the village.",
    highlights: ["Corner plot", "Commercial zoning", "Single detached", "4+1 rooms", "En-suite bathroom", "Green space in front", "Private pool", "Alaçatı old town"],
  },
  "pasalimani-denize-sifir-triplex-villa": {
    title: "Beachfront Triplex Villa",
    tag: "Beachfront",
    specs: ["Triplex", "520 m² plot", "290 m² net", "Private pool", "Full sea view"],
    intro:
      "A beachfront triplex villa in Paşalimanı with 290 m² net on a 520 m² plot. The ground floor has a large living room, a closed kitchen, a laundry room, a helper's room and a fireplace. The first floor has two en-suite bedrooms and two bedrooms sharing a bathroom, and the top floor has a large en-suite bedroom. The terrace on every floor has full sea views, and exercise equipment is set up on the top terrace. Air conditioning and automatic shutters are installed.",
    highlights: ["Beachfront", "Full sea-view terraces", "Private pool", "Triplex", "Fireplace", "Air conditioning", "Automatic shutters", "Helper's room", "Laundry room"],
  },
  "alacati-esyali-deniz-manzarali-villa": {
    title: "Furnished Villa with Sea Views",
    tag: "Furnished",
    specs: ["4+1", "500 m² garden", "50 m² private pool", "Fully furnished", "800 m to Ilıca beach"],
    intro:
      "A fully furnished 4+1 villa with sea views in Alaçatı, set in a 500 m² garden. Ilıca beach is 800 metres away and Alaçatı town centre 2 km. Every room has an en-suite bathroom and each villa has its own 50 m² pool, among detached villas with private security.",
    highlights: ["Fully furnished", "Sea view", "50 m² private pool", "En-suite bathrooms in all rooms", "Detached villa", "Private security", "800 m to Ilıca beach", "2 km to Alaçatı centre"],
  },
  "alacati-ilica-ikiz-villa": {
    title: "Ilıca Detached Twin Villa",
    tag: "New Build",
    specs: ["4+1", "200 m² living area", "80 m² terrace", "45 m² private pool", "700 m to the sea"],
    intro:
      "A completed \"detached twin\" villa project on a 1,000 m² plot in Ilıca: two mirror-image buildings joined by a pergola. The ground floor is for shared daily life and the upper floor for private rooms. The living room, pergola and pool are lined up along the rear facade, opening onto the garden and sea view. Each villa is a 4+1 with four bathrooms and 200 m² of living area, with an 80 m² terrace and a 45 m² private pool. The sea is 700 metres away and Alaçatı town centre 1.5 km. Main equipment: Rehau underfloor heating, Samsung VRF air conditioning in every room, a KNX smart-home system, cameras and alarm, a fireplace with a lift mechanism, Schüco joinery, a copper roof, thermowood cladding and a Franke built-in set.",
    highlights: ["Detached twin design", "Private pool", "80 m² terrace", "Rehau underfloor heating", "Samsung VRF air conditioning", "KNX smart home", "Cameras and alarm", "Franke built-in set", "Heat- and sound-insulated glazing", "700 m to the sea"],
  },
  "pasalimani-proje-deniz-manzarali-villa": {
    title: "Sea-View Project Villa",
    tag: "Project",
    specs: ["Full sea view", "Private pool", "Multi-level terraces", "Modern architecture"],
    intro:
      "A modern villa project in Paşalimanı with full sea views. Set on a slope, the building uses the view from every level through terraces and gardens that step across the floors. A pool, wide terraces and landscaped surroundings are key parts of the design. The images on this listing are 3D project renderings. Please get in touch for details.",
    highlights: ["Full sea view", "Private pool", "Multi-level terraces", "Modern architecture", "Landscaped surroundings"],
  },
  "alacati-hacimemis-havuzlu-tas-villa": {
    title: "Detached Stone Villa with Pool",
    tag: "Stone Villa",
    specs: ["4+1", "280 m² plot", "130 m² net", "Private pool", "En-suite bedrooms"],
    intro:
      "A single detached 4+1 stone villa on a 280 m² plot in Alaçatı Hacımemiş, with 130 m² net. A garden with a pool, a timber pergola and stone-wall textures carry the classic Alaçatı look. The bedrooms are en-suite and the living room has exposed timber beams.",
    highlights: ["Single detached", "Stone architecture", "Private pool", "4+1 rooms", "En-suite bathrooms", "Garden pergola"],
  },
  "alacati-ozel-tasarim-esyali-villa": {
    title: "Custom-Designed Furnished Ultra-Luxury Villa",
    tag: "Furnished",
    specs: ["3+1", "370 m² living area", "Heated pool", "Fully furnished", "3 fireplaces"],
    intro:
      "A custom-designed 3+1 villa in a sought-after part of Alaçatı, just 500 metres from the town centre, with 370 m² of living space, sold fully furnished. It has three fireplaces, two fully equipped kitchens and a separate laundry room. The heat-pump pool can be warmed up to 40°C, and the garden adds a fire pit, a four-season winter garden, an integrated sound system, an EV charging point, a coded entrance and a camera and security system.",
    highlights: ["500 m to the town centre", "Sold fully furnished", "Heat-pump pool", "Three fireplaces", "Four-season winter garden", "Fire pit", "EV charging", "Coded entrance and security"],
  },
  "mamurbaba-duz-ayak-mustakil-malikane": {
    title: "Single-Storey Detached Mansion",
    tag: "Mansion",
    specs: ["4+1 single storey", "850 m² plot", "400 m² net", "Private pool", "Smart home"],
    intro:
      "A fully detached single-storey 4+1 mansion in Mamurbaba with 400 m² net on an 850 m² plot. It offers a spacious high-volume living room, a private pool and a landscaped garden. Every room is air-conditioned, there are four bathrooms and a dressing room in the master suite, plus smart-home automation, cameras, Linea Rossa aluminium joinery, automatic shutters and strong thermal and sound insulation.",
    highlights: ["Fully detached", "Single storey", "Private pool", "Four bathrooms", "Dressing room", "Smart home", "Linea Rossa joinery", "Automatic shutters"],
  },
  "ilica-yuksek-tavanli-mustakil-villa": {
    title: "7+1 Ultra-Luxury Villa with Soaring Ceilings",
    tag: "Ultra Luxury",
    specs: ["7+1", "800 m² plot share", "450 m² net", "Private pool", "6.5 m ceilings"],
    intro:
      "A fully detached villa in Ilıca with roughly 450 m² net and an 800 m² plot share, close to Ilıca beach and Alaçatı. It has seven rooms and seven bathrooms. The living and dining area rises to 6.5 metres with a suspended ceiling and an architectural fireplace, and the wide terrace flows into the pool. Smart-home automation, Samsung VRF air conditioning, Rehau underfloor heating, a Dekton kitchen surface, Siemens built-in appliances, Grohe fittings and cameras throughout complete the specification.",
    highlights: ["Fully detached", "Private pool", "Seven rooms, seven bathrooms", "6.5 m ceiling height", "Smart home", "Samsung VRF", "Rehau underfloor heating", "Two-car parking"],
  },
  "ciftlikkoy-full-deniz-manzarali-malikane": {
    title: "Ultra-Luxury Mansion with Full Sea Views",
    tag: "Mansion",
    specs: ["4+1", "3,640 m² plot", "800 m² net", "90 m² pool", "200 m² gym"],
    intro:
      "A fully detached mansion in Çiftlikköy with uninterrupted sea views, 800 m² net on a 3,640 m² plot, sold fully furnished. It includes a 200 m² winter garden, a 100 m² annex (2+1), a 100 m² closed garage for two cars, a 200 m² Technogym gym, a 90 m² pool and a jacuzzi. Every bedroom is en-suite, with premium fittings, a BTicino smart-home system, 28 security cameras and a backup power setup of generator, regulator and UPS. The listing is held exclusively by our firm.",
    highlights: ["Full sea view", "Fully detached", "Sold fully furnished", "200 m² winter garden", "90 m² pool", "200 m² gym", "2+1 annex", "Exclusive listing"],
  },
  "ilica-invictus-sunset-deniz-manzarali-villa": {
    title: "Site Villa with Full Sea Views",
    tag: "Villa",
    specs: ["4+1", "400 m² plot", "185 m² net", "Private pool", "Full sea view"],
    intro:
      "A 4+1 villa of 185 m² net on a 400 m² plot inside the İnvictus Sunset complex in Ilıca, with uninterrupted sea views from every living area. It has a Siemens built-in kitchen, VRF air conditioning, open and covered parking and its own pool, while the complex adds a shared pool, social facilities and round-the-clock security.",
    highlights: ["Full sea view", "Inside a complex", "Private pool", "Shared pool and facilities", "VRF air conditioning", "Open and covered parking", "24/7 security"],
  },
  "fenerburnu-full-deniz-manzarali-esyali-villa": {
    title: "Furnished Turnkey Villa with Sea Views",
    tag: "Villa",
    specs: ["4+1", "610 m² plot", "260 m² net", "35 m² pool", "100 m to the beach"],
    intro:
      "A 4+1 villa of 260 m² net on a 610 m² plot in Fenerburnu, about 100 metres from the beach, with full sea views. Sold furnished and turnkey, it offers a 35 m² pool, hammam, sauna and jacuzzi, a Franke kitchen, VRF air conditioning, underfloor heating, a smart-home system and parking for four cars.",
    highlights: ["Full sea view", "Furnished and turnkey", "100 m to the beach", "35 m² pool", "Hammam, sauna, jacuzzi", "Underfloor heating", "Smart home", "Parking for four"],
  },
  "fenerburnu-6-1-deniz-manzarali-villa": {
    title: "6+1 Villa with Full Sea Views",
    tag: "Villa",
    specs: ["6+1", "600 m² plot", "Full sea view"],
    intro:
      "A spacious 6+1 villa on a 600 m² plot in Fenerburnu with full sea views. Tall glazing and wide terraces bring the view indoors, and the generous layout suits large families and anyone who likes to host. Contact us for details and a viewing.",
    highlights: ["Full sea view", "600 m² plot", "6+1 layout", "Wide terraces", "Floor-to-ceiling glazing"],
  },
  "dalyan-ozel-havuzlu-mustakil-villa": {
    title: "Detached Villa with Private Pool",
    tag: "Villa",
    specs: ["4 bedrooms", "650 m² plot", "Private pool", "Underfloor heating", "Smart home"],
    intro:
      "A fully detached villa on a 650 m² plot in Dalyan with a private pool. One bedroom sits on the ground floor and three en-suite bedrooms upstairs, while the large living and dining area opens to the garden and pool. Underfloor heating, a smart-home system, landscaped gardens and a pergola complete it.",
    highlights: ["Fully detached", "650 m² plot", "Private pool", "Three en-suite bedrooms upstairs", "Underfloor heating", "Smart home", "Landscaped garden", "Pergola"],
  },
};
