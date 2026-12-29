// All dimensions are bounding-box extents in metres, ordered bow to stern,
// port to starboard, bottom to top. 'estimated' flags every inferred axis.
// For unconfirmed sizes the link identifies the craft for further reading.
const inferred = { l: 'length', w: 'width', h: 'height' }
const fleet = franchise =>
  (id, name, variant, length, width, height, source, estimates = '', note = '', shape = id) => ({
    id, name, variant, franchise, length, width, height, shape, source, note,
    estimated: [...estimates].map(axis => inferred[axis])
  })

const trek = fleet('Star Trek')
const wars = fleet('Star Wars')
const bsg = fleet('Battlestar Galactica')
const alien = fleet('Alien')
const expanse = fleet('The Expanse')
const gate = fleet('Stargate')
const halo = fleet('Halo')
const massEffect = fleet('Mass Effect')
const interstellar = fleet('Interstellar')
const b5 = fleet('Babylon 5')

const ditl = id => 'https://www.ditl.org/ship-page.php?ClassID=' + id
const eas = page => 'https://www.ex-astris-scientia.org/schematics/' + page + '.htm'
const sw = page => 'https://www.starwars.com/databank/' + page
const jedi = page => 'https://www.jedipedia.net/wiki/' + page
const colonial = page => 'https://en.battlestarwiki.org/' + page
const halopedia = page => 'https://www.halopedia.org/' + page
const wiki = (page, lang = 'en') => 'https://' + lang + '.wikipedia.org/wiki/' + page
const fandom = (hub, page) => 'https://' + hub + '.fandom.com/wiki/' + page
const stargate = page => 'https://stargate-wiki.de/wiki/' + page

export const ships = [
  trek('enterprise-d', 'USS Enterprise-D', 'NCC-1701-D · Galaxy-class', 641, 470, 145, ditl('fedgalaxy'), '', 'Dimensions follow the Galaxy-class specifications in the Star Trek: The Next Generation Technical Manual.', 'galaxy'),
  wars('falcon', 'Millennium Falcon', 'YT-1300 light freighter', 34.75, 25.61, 8.27, sw('millennium-falcon'), 'wh', 'The official Star Wars Databank lists the length. Width and height are estimates.'),
  fleet('Firefly')('serenity', 'Serenity', 'Firefly-class transport · Series 3', 82, 52, 24, wiki('Serenity_(Firefly_vessel)'), '', 'The blueprints show the ship’s height with the landing gear down.'),
  wars('star-destroyer', 'Imperial Star Destroyer', 'Imperial I-class', 1600, 900, 450, sw('imperial-star-destroyer'), 'wh', 'Height includes the command tower.', 'destroyer'),
  wars('death-star', 'Death Star I', 'DS-1 · Orbital battle station', 160000, 160000, 160000, wiki('Death_Star'), '', 'The diameter follows current canon. Some older publications put it at 120 km.', 'deathstar'),
  trek('enterprise', 'USS Enterprise', 'NCC-1701 · Constitution-class', 289, 127.1, 72.6, ditl('fedconstitution'), '', 'The original Enterprise from the 1960s TV series.', 'constitution'),
  trek('voyager', 'USS Voyager', 'NCC-74656 · Intrepid-class', 343, 133, 66, ditl('fedintrepid'), '', 'Voyager is shown at impulse, with the variable-geometry warp pylons lowered.'),
  trek('enterprise-a', 'USS Enterprise-A', 'NCC-1701-A · Constitution-class refit', 305, 141, 72, eas('starfleet_ships1'), 'wh', 'The refitted Constitution class is 16 m longer than the original.', 'constitution'),
  trek('enterprise-b', 'USS Enterprise-B', 'NCC-1701-B · Excelsior-class refit', 467, 185, 100, ditl('fedexcelsior'), 'lwh', 'The estimates are based on the standard Excelsior class.', 'excelsior'),
  trek('enterprise-c', 'USS Enterprise-C', 'NCC-1701-C · Ambassador-class', 564, 338, 132, ditl('fedambassador'), '', 'DITL lists a length of 564 m, while Ex Astris Scientia gives 526 m.', 'constitution'),
  trek('enterprise-e', 'USS Enterprise-E', 'NCC-1701-E · Sovereign-class', 680, 240, 87, ditl('fedsovereign'), '', '', 'sovereign'),
  trek('enterprise-nx', 'Enterprise NX-01', 'NX-class · United Earth Starfleet', 225, 136, 33, wiki('Enterprise_(NX-01)'), 'lwh', 'These estimates show the NX-01 before its refit.', 'nx'),
  trek('enterprise-snw', 'USS Enterprise · SNW', 'NCC-1701 · Strange New Worlds', 442, 203, 100, eas('discovery_federation'), 'wh', 'Strange New Worlds depicts a much larger Enterprise than the original series.', 'constitution'),
  trek('enterprise-kelvin', 'USS Enterprise · Kelvin', 'NCC-1701 · Star Trek (2009)', 725, 304, 190, 'https://www.ex-astris-scientia.org/articles/new_enterprise_comment.htm', 'lwh', 'Estimates for the Kelvin timeline vary widely. This model uses the Blu-ray figure of about 2,380 feet.', 'constitution'),
  trek('discovery', 'USS Discovery', 'NCC-1031 · Crossfield-class', 750.5, 305, 90, eas('discovery_federation'), 'wh', 'The overall length includes the long warp nacelles. The estimated beam is based on the Crossfield-class top view at Ex Astris Scientia.'),
  trek('defiant', 'USS Defiant', 'NX-74205 · Defiant-class', 170.68, 134.11, 30.1, ditl('feddefiant'), '', 'The ship’s size varies across episodes and reference books. These dimensions come from the Star Trek: Deep Space Nine Technical Manual.'),
  trek('excelsior', 'USS Excelsior', 'NCC-2000 · Excelsior-class', 467, 185, 100, ditl('fedexcelsior')),
  trek('nebula', 'USS Phoenix', 'NCC-65420 · Nebula-class', 442.23, 318.11, 108.33, ditl('fednebula'), '', 'Different Nebula-class variants carry different equipment above the saucer.'),
  trek('reliant', 'USS Reliant', 'NCC-1864 · Miranda-class', 230, 127.1, 51, ditl('fedmiranda'), 'wh', 'Approximate dimensions for the Miranda class.', 'miranda'),
  trek('prometheus', 'USS Prometheus', 'NX-59650 · Prometheus-class', 415, 163, 64, ditl('fedprometheus'), '', 'The dimensions cover all three sections docked together.'),
  trek('akira', 'USS Thunderchild', 'NCC-63549 · Akira-class', 464.43, 316.67, 87.43, ditl('fedakira')),
  trek('oberth', 'USS Grissom', 'NCC-638 · Oberth-class', 150.81, 87, 41, ditl('fedoberth'), 'wh'),
  trek('equinox', 'USS Equinox', 'NCC-72381 · Nova-class', 165, 62, 34, ditl('fednova'), 'wh', '', 'nova'),
  trek('centaur', 'USS Centaur', 'NCC-42043 · Centaur-class', 381.87, 230, 58.54, ditl('fedcentaur'), 'wh', '', 'miranda'),
  trek('pasteur', 'USS Pasteur', 'NCC-58928 · Olympic-class', 239, 93, 96, ditl('fedolympic'), 'lw', 'A spherical hull takes the place of the usual saucer section on this hospital ship.', 'olympic-trek'),
  trek('rio-grande', 'USS Rio Grande', 'NCC-72452 · Danube-class', 23.1, 14, 6, ditl('feddanube'), '', 'One of the small, multipurpose runabouts stationed at Deep Space Nine.', 'danube'),
  trek('bozeman', 'USS Bozeman', 'NCC-1941 · Soyuz-class', 243, 150, 63, ditl('fedsoyuz'), 'wh', '', 'soyuz'),
  trek('budapest', 'USS Budapest', 'NCC-64923 · Norway-class', 364.77, 225.61, 52.48, ditl('fednorway'), '', '', 'norway'),
  trek('firebrand', 'USS Firebrand', 'NCC-68723 · Freedom-class', 453, 231.6, 119, ditl('fedfreedom'), 'lwh', 'The saucer diameter sets the scale for this ship with a single warp nacelle.', 'freedom'),
  trek('essex', 'USS Essex', 'NCC-173 · Daedalus-class', 121, 48, 40, ditl('feddaedalus'), '', '', 'daedalus-trek'),
  trek('cerritos', 'USS Cerritos', 'NCC-75567 · California-class · Lower Decks', 535.2, 345, 143, eas('low_federation'), 'wh', 'Producer Brad Winters gave a length of 535.2 m. The width and height are estimates based on the California-class profile.', 'california'),
  trek('birdprey', 'Klingon Bird-of-Prey', 'HMS Bounty · Scout', 109, 92, 20, ditl('klibirdofprey'), 'wh', 'Size varies by model. The angle of the wings affects both height and wingspan.'),
  trek('brel', 'B’rel', 'Klingon Bird-of-Prey', 327, 276, 60, ditl('klibrel'), 'lwh', 'DITL identifies the B’rel class as the larger Bird-of-Prey variant. Other sources reverse the class names.', 'birdprey'),
  trek('ktinga', 'IKS Amar', 'K’t’inga-class · Klingon Empire', 246, 160, 68, ditl('kliktinga')),
  trek('vorcha', 'IKS Bortas', 'Vor’cha-class · Klingon Empire', 481.32, 341.76, 106.87, ditl('klivorcha')),
  trek('neghvar', 'IKS Negh’Var', 'Negh’Var-class · Klingon Empire', 682.32, 470.09, 136.65, ditl('klineghvar')),
  trek('warbird', 'Romulan Warbird', 'D’deridex-class', 1041.65, 772.43, 285.47, ditl('romdderidex')),
  trek('borgcube', 'Borg Cube', 'Borg Collective · Standard cube', 3000, 3000, 3000, eas('borg_ships'), 'lwh', 'An edge length of about 3 km is consistent with the volume of roughly 28 km³ given in “Dark Frontier.”'),
  trek('borgsphere', 'Borg Sphere', 'Borg Collective · First Contact', 450, 450, 450, eas('borg_ships'), 'lwh', 'Scale charts for Star Trek: First Contact suggest a diameter of about 450 m.'),

  wars('death-star-2', 'Death Star II', 'DS-2 · Orbital battle station', 200000, 200000, 200000, wiki('Death_Star'), '', 'The model uses the planned diameter of the completed station. In Return of the Jedi, construction is still underway.', 'deathstar'),
  wars('isd2', 'Imperial II Star Destroyer', 'Imperial II-class', 1600, 900, 450, jedi('Imperium-II-Klasse_Sternenzerstörer'), 'wh', 'The second generation retains the original hull length.', 'destroyer'),
  wars('victory', 'Victory Star Destroyer', 'Victory-class', 900, 565, 290, jedi('Sieges-Klasse_Sternenzerstörer'), 'wh', '', 'destroyer'),
  wars('resurgent', 'Finalizer', 'Resurgent-class · First Order', 2915.84, 1483, 532, sw('first-order-star-destroyer'), 'wh', '', 'destroyer'),
  wars('executor', 'Executor', 'Super Star Destroyer', 19000, 6400, 1900, jedi('Exekutor-Klasse_Sternenschlachtschiff'), '', 'The official Star Wars Databank lists Darth Vader’s flagship as 19 km long. Width and height come from Jedipedia’s specifications for the class.'),
  wars('venator', 'Venator Star Destroyer', 'Republic attack cruiser', 1137, 548, 268, jedi('Venator-Klasse_Sternenzerstörer'), '', 'All three dimensions come from Star Wars Legends. The official Star Wars Databank gives a length of 1,155 m.'),
  wars('acclamator', 'Acclamator', 'Republic assault ship', 752, 460, 183, jedi('Acclamator-Klasse_Angriffstransporter')),
  wars('xwing', 'X-wing', 'T-65 · Rebel Alliance', 13.4, 11.76, 4.86, sw('x-wing-starfighter'), 'wh', 'The Star Wars Databank lists a length of 13.4 m. Older sources put the T-65 at 12.5 m.'),
  wars('xwing-t70', 'Resistance X-wing', 'T-70 · Resistance', 12.48, 11.3, 4.6, sw('resistance-x-wing'), 'wh', '', 'xwing'),
  wars('ywing', 'Y-wing', 'Republic bomber', 23.4, 14.99, 5.1, sw('y-wing-starfighter'), 'wh', 'The longer Clone Wars variant has enclosed engines. The height is an estimate based on the model in flight with the landing gear retracted.'),
  wars('awing', 'A-wing', 'RZ-1 · Rebel Alliance', 6.9, 4.47, 2.24, sw('a-wing-fighter'), 'wh'),
  wars('bwing', 'B-wing', 'A/SF-01 · Rebel Alliance', 2.9, 7.3, 16.9, sw('b-wing-fighter'), 'lw', 'The Star Wars Databank lists 16.9 m as the length. With the main wing upright, that measurement is the fighter’s height.'),
  wars('tie', 'TIE Fighter', 'TIE/LN · Galactic Empire', 8.99, 6.7, 10.83, sw('tie-fighter'), 'wh', 'The measurements include both solar panels.'),
  wars('tie-fo', 'First Order TIE Fighter', 'TIE/fo · First Order', 6.69, 6.34, 8.17, sw('first-order-tie-fighter'), 'wh', '', 'tie'),
  wars('tie-advanced', 'Darth Vader’s TIE Fighter', 'TIE Advanced x1', 5.8, 6.1, 4, sw('darth-vader-s-tie-fighter'), 'wh', '', 'tiebomber'),
  wars('interceptor', 'TIE Interceptor', 'TIE/IN · Galactic Empire', 9.6, 8.1, 6.6, sw('tie-interceptor'), 'wh'),
  wars('tiebomber', 'TIE Bomber', 'TIE/sa · Galactic Empire', 7.8, 8.6, 5, jedi('TIE/sa-Bomber'), '', 'These dimensions come from Star Wars Legends.'),
  wars('tantive', 'Tantive IV', 'CR90 corvette', 126.68, 48, 32, sw('tantive-iv'), 'wh', 'The current Star Wars Databank gives a length of 126.68 m. Some older sources list 150 m.'),
  wars('nebulon', 'Nebulon-B', 'EF76 escort frigate', 300, 72, 166, jedi('Nebulon-B-Fregatte'), 'wh'),
  wars('home-one', 'Home One', 'MC80 · Admiral Ackbar’s flagship', 1200, 385, 200, sw('home-one'), 'wh', '', 'moncal'),
  wars('liberty', 'Liberty', 'MC80 · Mon Calamari cruiser', 1200, 690, 170, sw('mon-calamari-star-cruiser'), 'wh', 'The broad wings make this variant wider than Home One.', 'moncal'),
  wars('profundity', 'Profundity', 'MC75 · Admiral Raddus’s flagship', 1204.44, 289, 524, sw('the-profundity'), 'wh', '', 'moncal'),
  wars('slave1', 'Slave I', 'Firespray · Boba Fett’s ship', 21.5, 21.3, 7.8, jedi('Sklave_I'), '', 'These Star Wars Legends dimensions show the ship in its landing position. It flies upright.'),
  wars('lambda', 'Imperial Shuttle', 'Lambda-class · T-4a', 20, 33, 22, jedi('Lambda-Klasse_T-4a_Fähre'), 'wh', 'Wingspan depends on the angle of the two side wings.'),
  wars('razorcrest', 'Razor Crest', 'ST-70 · The Mandalorian', 24.25, 16.47, 9.1, sw('razor-crest'), 'lwh', 'Estimated dimensions for Din Djarin’s gunship.'),
  wars('n1', 'Naboo Starfighter', 'N-1 · Naboo', 11, 6.8, 2.5, sw('naboo-n-1-starfighter'), 'wh'),
  wars('lucrehulk', 'Lucrehulk', 'Trade Federation battleship', 3356.9, 3009, 1028.77, sw('trade-federation-battleship')),
  wars('core-ship', 'Lucrehulk Core Ship', 'Trade Federation · Core module', 696, 696, 914, jedi('Lucrehulk-Klasse_Kernschiff'), '', 'The central module can detach from the outer ring. The overall height includes both command towers.'),
  wars('ebon-hawk', 'Ebon Hawk', 'Dynamic-class · Knights of the Old Republic', 24, 20, 4, jedi('Ebon_Hawk'), 'wh'),
  wars('invisible-hand', 'Invisible Hand', 'Providence-class · Separatists', 1088, 198, 347, jedi('Providenz-Klasse_Zerstörer'), '', 'The model of General Grievous’s flagship uses the dimensions of the smaller Providence variant.'),

  bsg('galactica', 'Galactica', 'Jupiter-class · BSG 75', 1438.64, 536.84, 183.32, colonial('Galactica_(TRS)'), '', 'Visual effects artist Lee Stringer supplied these dimensions. The flight pods are extended.'),
  bsg('pegasus', 'Pegasus', 'Mercury-class · BSG 62', 1789.8, 750, 250, colonial('Pegasus_(TRS)'), 'wh', '', 'galactica'),
  bsg('viper', 'Viper Mk II', 'Colonial fighter', 8.4, 4.7, 2.7, colonial('Viper_Mark_II')),
  bsg('viper-vii', 'Viper Mk VII', 'Colonial fighter', 9.8, 5.6, 3, colonial('Viper_Mark_VII'), '', '', 'viper'),
  bsg('raptor', 'Raptor', 'Colonial reconnaissance craft', 8.6, 5.6, 2.9, colonial('Raptor')),
  bsg('colonial-one', 'Colonial One', 'Presidential transport · Colonial Heavy 798', 84.5, 15, 22, colonial('Colonial_One')),
  bsg('raider', 'Cylon Raider', 'Reimagined series', 8.94, 5.59, 1.52, colonial('Cylon_Raider_(RDM)')),
  bsg('basestar', 'Cylon Basestar', 'Reimagined series', 1896, 1030.69, 265.17, colonial('Basestar_(TRS)'), 'l', 'The production team’s length figure appears to cover only half of the basestar.'),
  bsg('zephyr', 'Zephyr', 'Passenger liner · Ring ship', 1219.2, 381, 381, colonial('Zephyr')),
  bsg('olympic', 'Olympic Carrier', 'Passenger liner · Olympic-class', 251.46, 39.62, 22.86, colonial('Olympic_Carrier'), '', 'The measurements were converted from feet to meters.'),
  bsg('gemenon', 'Gemenon Traveller', 'Colonial freighter', 60.1, 17.7, 21.7, colonial('Gemenon_Traveller')),

  halo('pillar', 'UNSC Pillar of Autumn', 'Halcyon-class · C-709', 1171, 352, 398, halopedia('UNSC_Pillar_of_Autumn')),
  halo('infinity', 'UNSC Infinity', 'Infinity-class · INF-101', 5694.2, 833.3, 1041.2, halopedia('UNSC_Infinity')),
  halo('forward', 'UNSC Forward Unto Dawn', 'Charon-class · FFG-201', 489.71, 155.58, 139.2, halopedia('UNSC_Forward_Unto_Dawn')),
  halo('spirit', 'UNSC Spirit of Fire', 'Phoenix-class · CFV-88', 2500, 856, 689, halopedia('Spirit_of_Fire')),
  halo('solace', 'Long Night of Solace', 'CSO-class supercarrier · Covenant', 28960, 11447, 3563, halopedia('Long_Night_of_Solace')),
  halo('truth', 'Truth and Reconciliation', 'CCS-class battlecruiser · Covenant', 1782.2, 861.7, 230.8, halopedia('Truth_and_Reconciliation')),
  halo('amber-clad', 'UNSC In Amber Clad', 'Stalwart-class · FFG-142', 478, 152, 112, halopedia('UNSC_In_Amber_Clad'), '', '', 'forward'),
  halo('marathon', 'UNSC Marathon', 'Marathon-class heavy cruiser', 1192, 293, 375, halopedia('UNSC_Marathon'), '', '', 'pillar'),
  halo('autumn-ii', 'UNSC Pillar of Autumn II', 'Autumn-class cruiser', 1425, 383, 431, halopedia('UNSC_Pillar_of_Autumn_II'), '', '', 'pillar'),
  halo('dawn-under-heaven', 'UNSC Dawn Under Heaven', 'Halcyon-class light cruiser', 1170, 351, 413, halopedia('UNSC_Dawn_Under_Heaven'), '', '', 'pillar'),
  halo('shadow-of-intent', 'Shadow of Intent', 'CAS-class assault carrier · Covenant', 5347, 2118, 746, halopedia('Shadow_of_Intent'), '', '', 'solace'),
  halo('ardent-prayer', 'Ardent Prayer', 'SDV-class corvette · Covenant', 956, 399, 175, halopedia('Ardent_Prayer'), '', '', 'truth'),
  halo('maugen', 'Maugen', 'RCS-class armored cruiser · Covenant', 2000, 1000, 300, halopedia('RCS-class_armored_cruiser'), '', '', 'truth'),

  alien('nostromo', 'USCSS Nostromo', 'Weyland-Yutani · Class M', 334, 215, 98, wiki('USCSS_Nostromo', 'fr'), 'lwh', 'Estimates for the tug alone, without the refinery, vary. This model uses a length of 334 m. Other sources put it at about 244 m.'),
  alien('sulaco', 'USS Sulaco', 'Conestoga-class · USCM', 731.6, 99.6, 182.9, wiki('USS_Sulaco', 'fr'), 'lwh', 'This model uses the larger of two published sizes. Some sources give a length of 385 m.'),
  alien('prometheus-alien', 'USCSS Prometheus', 'Weyland · Research vessel', 130, 77, 36, fandom('avp', 'USCSS_Prometheus'), 'lwh', 'The position of the swiveling engines affects the ship’s overall dimensions.'),
  expanse('rocinante', 'Rocinante', 'Corvette-class · Formerly Tachi', 46, 12, 12, fandom('theexpanse', 'Rocinante_(TV)'), 'lwh', 'The TV version has decks stacked perpendicular to the ship’s long axis, which runs from the nose to the engine.'),
  expanse('donnager', 'MCRN Donnager', 'Donnager-class · Martian Navy', 475, 150, 135, fandom('theexpanse', 'Donnager_(TV)'), 'lwh', 'Rounded dimensions for the battleship as it appears in the TV series.'),
  gate('daedalus', 'USS Daedalus', 'BC-304 · Earth forces', 732, 367, 135, stargate('BC-304'), 'lwh', 'The digital model’s dimensions are disputed. Some scenes in the series suggest a much smaller ship.'),
  gate('hatak', 'Ha’tak', 'Goa’uld mothership', 1000, 950, 400, stargate('Ha%27tak'), 'w', 'A 2020 concept drawing gives an overall length of 1,000 m, a height of 400 m and a 450 m base on each side of the central pyramid. Other drawings show different dimensions.'),
  gate('puddlejumper', 'Puddle Jumper', 'Ancient gateship', 9.8, 3.4, 2.7, stargate('Puddle_Jumper'), '', 'These dimensions come from the digital model used in season 4 of Stargate Atlantis. The physical set was longer.'),
  gate('jumper-original', 'Puddle Jumper · Original', 'Ancient gateship · Season 1', 8.6, 3.6, 3, stargate('Puddle_Jumper'), '', 'The original digital model from Stargate Atlantis. A longer version replaced it in later seasons.', 'puddlejumper'),
  massEffect('normandy', 'SSV Normandy', 'SR-1 · Systems Alliance', 170, 80, 22, wiki('Normandy_(Mass_Effect)'), 'wh'),
  massEffect('normandy-2', 'Normandy SR-2', 'SR-2 · Cerberus', 216, 96, 24, wiki('Normandy_(Mass_Effect)'), '', 'The SR-2’s size varies across depictions.', 'normandy'),
  fleet('2001: A Space Odyssey')('discovery-one', 'Discovery One', 'Research vessel · XD-1', 140.1, 16.7, 17, wiki('Discovery_One'), '', 'The film and the novel give different dimensions.'),
  interstellar('endurance', 'Endurance', 'Ring-shaped exploration ship', 64, 64, 14, fandom('interstellarfilm', 'Endurance'), 'lwh', 'The measurements cover the outer limits of the ring, shown here in a horizontal position.'),
  interstellar('ranger', 'Ranger', 'NASA · Lander', 14, 8, 3.5, fandom('interstellarfilm', 'Ranger'), 'lwh', 'No single scale is confirmed for both the physical set and the craft shown in space.'),
  fleet('The Orville')('orville', 'USS Orville', 'ECV-197 · Planetary Union', 337, 185, 90, fandom('orville', 'USS_Orville'), 'lwh', 'The estimates include all three drive rings.'),
  fleet('Red Dwarf')('red-dwarf', 'Red Dwarf', 'Jupiter Mining Corporation', 9656, 3200, 2500, fandom('reddwarf', 'Red_Dwarf_(ship)'), 'lwh', 'The length is the commonly cited six miles, converted to meters. The model changes over the course of the series.'),

  fleet('Independence Day')('city-destroyer', 'City Destroyer', 'Alien destroyer · 1996', 24140, 24140, 1600, wiki('Independence_Day_(1996_film)'), 'h', 'In the film, the ships hovering over cities measure 15 miles across.', 'ufo'),
  fleet('Avatar')('venture-star', 'ISV Venture Star', 'Interstellar Vehicle · RDA', 1646, 330, 218, wiki('ISV_Venture_Star', 'fr'), '', 'The measurements show the ship in cruise configuration without its much larger solar sail.'),
  b5('babylon5', 'Babylon 5', 'Space station · Earth Alliance', 8047, 1609, 1609, wiki('Babylon_5'), 'wh', 'The station is five miles long. Its diameter ranges from half a mile to a mile.'),
  b5('white-star', 'White Star', 'Minbari · Rangers', 475, 301, 92, fandom('babylon5', 'White_Star_class'), 'lwh', 'Estimates of the White Star’s length vary widely.'),
  b5('star-fury', 'Starfury', 'Aurora-class · Earth Alliance', 9.56, 17.87, 8.08, fandom('babylon5', 'Aurora-class_Starfury'), 'lwh', 'The outboard engines make this fighter considerably wider than it is long.'),
  b5('omega', 'EAS Agamemnon', 'Omega-class · Earth Alliance', 1714, 348, 485, fandom('babylon5', 'Omega_class_destroyer'), 'lwh', 'As the middle section rotates, the ship’s height changes.'),
  fleet('Lexx')('lexx', 'Lexx', 'Living spaceship', 10000, 3800, 1800, wiki('Lexx_–_The_Dark_Zone', 'de'), 'lwh', 'The model scales the organic hull to an overall length of about 10 km.'),
  fleet('The Hitchhiker’s Guide to the Galaxy')('heart-of-gold', 'Heart of Gold', 'Original novel', 150, 43, 35, fandom('hitchhikers', 'Heart_of_Gold'), 'lwh', 'This model follows the slender design described in the novel. The ship is spherical in the film.'),
  fleet('Cowboy Bebop')('swordfish', 'Swordfish II', 'Spike Spiegel’s MONO racer', 13.3, 14.8, 4.8, fandom('cowboybebop', 'Swordfish_II'), 'lwh', 'The wingspan is measured with the wings fully extended.'),
  fleet('Andromeda')('andromeda', 'Andromeda Ascendant', 'Glorious Heritage · XMC-10-284', 1301, 976, 325, wiki('Andromeda_(Fernsehserie)', 'de'), 'wh'),
  fleet('Futurama')('planet-express', 'Planet Express Ship', 'Delivery ship · Old Bessie', 24, 12, 9, 'https://theinfosphere.org/Planet_Express_Ship', 'lwh', 'The size is a rough estimate based on the characters’ heights. The proportions vary from episode to episode.'),
  fleet('Space Battleship Yamato')('yamato', 'Yamato', 'Space battleship · 2199', 333, 61.77, 99.47, fandom('yamato', 'Yamato_(2199)'), 'lwh', 'Space Battleship Yamato 2199 depicts a larger ship than the original 1974 series.'),
]
