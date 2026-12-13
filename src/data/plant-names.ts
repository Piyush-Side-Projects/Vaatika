// A wide, offline directory of plant names for the Add Plant typeahead. Unlike the care
// catalogue it holds only names, so it can cover far more plants: fruit, vegetables, herbs,
// spices, flowers, houseplants, trees and climbers grown in Indian homes and gardens.
// Each row is "Common name|aliases (Hindi, regional, other English)|Scientific name|kind",
// where kind is F fruit, V vegetable, H herb or spice, L flower, O ornamental, C climber.
import type { Kind } from './catalog.ts';

export type NamedPlant = { name: string; aliases: string[]; scientific: string; kind: Kind };

const KINDS: Record<string, Kind> = {
  F: 'Fruit',
  V: 'Vegetable',
  H: 'Herb',
  L: 'Flower',
  O: 'Ornamental',
  C: 'Climber',
};

const ROWS = `
Apple|Seb,Saib|Malus domestica|F
Crab apple||Malus sylvestris|F
Wood apple|Bael,Bel,Bilva,Stone apple|Aegle marmelos|F
Elephant apple|Kaith,Kath bel,Kaitha|Limonia acidissima|F
Custard apple|Sitaphal,Sharifa,Sugar apple|Annona squamosa|F
Bullock's heart|Ramphal,Ox heart|Annona reticulata|F
Soursop|Hanuman phal,Laxman phal,Graviola|Annona muricata|F
Cherimoya||Annona cherimola|F
Rose apple|Gulab jamun phal,Jambu|Syzygium jambos|F
Water apple|Jamrul,Wax apple,Java apple,Bell fruit|Syzygium samarangense|F
Malay apple|Malay rose apple,Pink jambu|Syzygium malaccense|F
Cashew apple|Kaju,Cashew|Anacardium occidentale|F
Star apple|Caimito|Chrysophyllum cainito|F
Kei apple||Dovyalis caffra|F
Monkey jack|Barhal,Lakoocha|Artocarpus lacucha|F
Jackfruit|Kathal,Panas|Artocarpus heterophyllus|F
Breadfruit|Bakri chajhar|Artocarpus altilis|F
Pineapple|Ananas|Ananas comosus|F
Kiwi|Kiwifruit,Chinese gooseberry|Actinidia deliciosa|C
Pear|Nashpati,Babugosha|Pyrus communis|F
Asian pear|Nashi,Sand pear|Pyrus pyrifolia|F
Peach|Aadu,Aaru|Prunus persica|F
Nectarine||Prunus persica var. nucipersica|F
Plum|Aloo bukhara,Alubukhara|Prunus domestica|F
Apricot|Khubani,Zardalu|Prunus armeniaca|F
Cherry|Cheri,Sweet cherry|Prunus avium|F
Sour cherry||Prunus cerasus|F
Almond|Badam|Prunus dulcis|F
Walnut|Akhrot|Juglans regia|F
Pistachio|Pista|Pistacia vera|F
Persimmon|Japani phal,Amlok|Diospyros kaki|F
Loquat|Lokat,Japanese plum|Eriobotrya japonica|F
Quince|Bihi|Cydonia oblonga|F
Avocado|Butter fruit,Makhanphal|Persea americana|F
Litchi|Lychee,Lichi|Litchi chinensis|F
Longan||Dimocarpus longan|F
Rambutan||Nephelium lappaceum|F
Mangosteen|Mangustan|Garcinia mangostana|F
Kokum|Ratamba,Bhirand|Garcinia indica|F
Durian||Durio zibethinus|F
Watermelon|Tarbooz,Tarbuj|Citrullus lanatus|F
Muskmelon|Kharbooza,Cantaloupe,Melon|Cucumis melo|F
Honeydew melon||Cucumis melo var. inodorus|F
Ber|Indian jujube,Bor,Jujube,Badari|Ziziphus mauritiana|F
Chinese jujube|Red date|Ziziphus jujuba|F
Phalsa|Falsa,Grewia|Grewia asiatica|F
Karonda|Karanda,Christ's thorn|Carissa carandas|F
Kinnow|Kinu|Citrus reticulata x sinensis|F
Mandarin|Santra,Narangi,Tangerine|Citrus reticulata|F
Grapefruit|Chakotra|Citrus x paradisi|F
Pomelo|Chakotra,Bataviya nimbu|Citrus maxima|F
Kaffir lime|Makrut lime|Citrus hystrix|H
Key lime|Kagzi nimbu|Citrus aurantiifolia|F
Calamondin|Calamansi|Citrus x microcarpa|F
Kumquat||Citrus japonica|F
Citron|Bijora,Galgal|Citrus medica|F
Bitter orange|Seville orange|Citrus x aurantium|F
Passion fruit|Krishna phal|Passiflora edulis|C
Granadilla|Sweet granadilla|Passiflora ligularis|C
Cape gooseberry|Rasbhari,Golden berry,Gooseberry,Physalis|Physalis peruviana|F
Star gooseberry|Harfarauri,Otaheite gooseberry|Phyllanthus acidus|F
Raspberry|Rasbhari|Rubus idaeus|F
Blackberry||Rubus fruticosus|F
Blueberry||Vaccinium corymbosum|F
Cranberry||Vaccinium macrocarpon|F
Red currant||Ribes rubrum|F
Black currant||Ribes nigrum|F
Elderberry||Sambucus nigra|F
Goji berry|Wolfberry|Lycium barbarum|F
Olive|Jaitun|Olea europaea|F
Date palm|Khajur,Khajoor|Phoenix dactylifera|F
Coconut|Nariyal|Cocos nucifera|F
Tamarind|Imli|Tamarindus indica|F
Sweet tamarind|Jungle jalebi,Manila tamarind,Vilayati imli|Pithecellobium dulce|F
Bilimbi|Bilimbi,Cucumber tree,Belambu|Averrhoa bilimbi|F
Wax jambu|Jamrul|Syzygium aqueum|F
Surinam cherry|Pitanga|Eugenia uniflora|F
Barbados cherry|Acerola,West Indian cherry|Malpighia emarginata|F
Singapore cherry|Jamaica cherry,Panama berry|Muntingia calabura|F
Miracle fruit|Miracle berry|Synsepalum dulcificum|F
Jaboticaba||Plinia cauliflora|F
Egg fruit|Canistel,Yellow sapote|Pouteria campechiana|F
Mamey sapote||Pouteria sapota|F
Black sapote|Chocolate pudding fruit|Diospyros nigra|F
Velvet apple|Mabolo|Diospyros blancoi|F
Mahua|Mahwa,Mohua|Madhuca longifolia|F
Khirni|Ceylon iron wood|Manilkara hexandra|F
Chironji|Charoli,Buchanania|Buchanania cochinchinensis|F
Lasoda|Gunda,Indian cherry,Cordia|Cordia myxa|F
Fig|Anjeer,Anjir|Ficus carica|F
Cluster fig|Gular,Umbar|Ficus racemosa|F
Pitaya|Dragon fruit|Selenicereus undatus|F
Prickly pear|Nagphani,Opuntia|Opuntia ficus-indica|F
Sea buckthorn|Leh berry|Hippophae rhamnoides|F
Mulberry|Shahtoot,Toot|Morus alba|F
Black mulberry||Morus nigra|F
Banana|Kela|Musa acuminata|F
Plantain|Kachcha kela,Raw banana|Musa x paradisiaca|V
Grape|Angoor,Grapes|Vitis vinifera|C
Muscadine grape||Vitis rotundifolia|C
Pumpkin|Kaddu,Sitaphal,Kashiphal|Cucurbita moschata|V
Red pumpkin|Lal kaddu|Cucurbita maxima|V
Zucchini|Courgette|Cucurbita pepo|V
Squash|Summer squash|Cucurbita pepo|V
Ash gourd|Petha,Winter melon,Safed kaddu|Benincasa hispida|V
Snake gourd|Chichinda,Padwal|Trichosanthes cucumerina|V
Pointed gourd|Parwal,Parval|Trichosanthes dioica|V
Ivy gourd|Kundru,Tindora,Tondli|Coccinia grandis|V
Sponge gourd|Gilki,Nenua,Loofah|Luffa aegyptiaca|V
Round gourd|Tinda,Indian squash|Praecitrullus fistulosus|V
Spiny gourd|Kakoda,Kantola,Teasel gourd|Momordica dioica|V
Chayote|Chow chow,Iskus,Squash|Sechium edule|V
Armenian cucumber|Kakdi,Kakri,Snake cucumber|Cucumis melo var. flexuosus|V
Long melon|Kakdi|Cucumis melo var. flexuosus|V
Gherkin|Kheera|Cucumis sativus|V
Potato|Aloo,Alu|Solanum tuberosum|V
Purple yam|Ratalu,Kand|Dioscorea alata|V
Elephant foot yam|Suran,Jimikand,Oal|Amorphophallus paeoniifolius|V
Taro|Arbi,Colocasia,Arvi|Colocasia esculenta|V
Tapioca|Cassava,Kappa,Simla aloo|Manihot esculenta|V
Beetroot|Chukandar,Beet|Beta vulgaris|V
Turnip|Shalgam|Brassica rapa|V
Kohlrabi|Ganth gobhi,Knol khol|Brassica oleracea var. gongylodes|V
Broccoli|Hari gobhi|Brassica oleracea var. italica|V
Brussels sprouts||Brassica oleracea var. gemmifera|V
Kale|Karam saag,Haak|Brassica oleracea var. sabellica|V
Collard greens|Haak saag|Brassica oleracea var. viridis|V
Mustard greens|Sarson,Sarson saag,Rai|Brassica juncea|V
Pak choi|Bok choy,Chinese cabbage|Brassica rapa subsp. chinensis|V
Napa cabbage|Chinese cabbage|Brassica rapa subsp. pekinensis|V
Red cabbage|Lal patta gobhi|Brassica oleracea var. capitata f. rubra|V
Arugula|Rocket,Taramira,Rucola|Eruca vesicaria|V
Swiss chard|Chard,Silver beet|Beta vulgaris subsp. vulgaris|V
Amaranth|Chaulai,Rajgira,Lal saag,Cholai|Amaranthus tricolor|V
Malabar spinach|Poi saag,Basella|Basella alba|C
Water spinach|Kalmi saag,Kangkong|Ipomoea aquatica|V
Bathua|Chenopodium,Lamb's quarters|Chenopodium album|V
Dill|Suva,Soya,Shepu|Anethum graveolens|H
Sorrel|Chukka,Ambadi|Rumex acetosa|V
Roselle|Gongura,Ambadi,Lal ambari|Hibiscus sabdariffa|V
Drumstick|Moringa,Sahjan,Sajna,Shevga|Moringa oleifera|V
Cluster beans|Gawar,Guar phali|Cyamopsis tetragonoloba|V
Broad beans|Bakla,Fava beans|Vicia faba|V
Lima beans|Double beans|Phaseolus lunatus|V
Runner beans||Phaseolus coccineus|C
Hyacinth bean|Sem,Papdi,Val,Lablab|Lablab purpureus|C
Sword bean|Bada sem|Canavalia gladiata|C
Winged bean|Chaudhari sem,Goa bean|Psophocarpus tetragonolobus|C
Yardlong bean|Lobia,Barbati,Chawli,Asparagus bean|Vigna unguiculata subsp. sesquipedalis|C
Cowpea|Lobia,Chawli|Vigna unguiculata|V
Mung bean|Moong|Vigna radiata|V
Chickpea|Chana|Cicer arietinum|V
Pigeon pea|Arhar,Toor,Tuvar|Cajanus cajan|V
Soybean|Soya|Glycine max|V
Peanut|Moongphali,Groundnut|Arachis hypogaea|V
Sweet corn|Makka,Bhutta,Maize,Corn|Zea mays|V
Asparagus|Shatavari|Asparagus officinalis|V
Celery|Ajmod|Apium graveolens|V
Leek|Vilayati pyaz|Allium ampeloprasum|V
Onion|Pyaz,Kanda|Allium cepa|V
Shallot|Sambar onion,Chhoti pyaz|Allium cepa var. aggregatum|V
Chives||Allium schoenoprasum|H
Garlic chives|Chinese chives,Nira|Allium tuberosum|H
Artichoke|Hathi chak|Cynara cardunculus var. scolymus|V
Jerusalem artichoke|Hathi chak,Sunchoke|Helianthus tuberosus|V
Parsnip||Pastinaca sativa|V
Rhubarb|Revand chini|Rheum rhabarbarum|V
Bell pepper|Shimla mirch,Capsicum|Capsicum annuum|V
Bird's eye chilli|Dhani,Kanthari|Capsicum frutescens|V
Ghost pepper|Bhut jolokia,Naga chilli|Capsicum chinense|V
Habanero||Capsicum chinense|V
Jalapeno||Capsicum annuum|V
Tomatillo||Physalis philadelphica|V
Turkey berry|Sundakkai,Pea eggplant|Solanum torvum|V
Black nightshade|Makoi|Solanum nigrum|V
Mushroom|Khumb,Button mushroom|Agaricus bisporus|V
Microgreens||Various|V
Wheatgrass|Gehun ghas|Triticum aestivum|H
Lettuce|Salad patta|Lactuca sativa|V
Iceberg lettuce||Lactuca sativa var. capitata|V
Romaine lettuce|Cos lettuce|Lactuca sativa var. longifolia|V
Endive||Cichorium endivia|V
Chicory|Kasni|Cichorium intybus|V
Parsley|Ajmood|Petroselinum crispum|H
Oregano|Sathra|Origanum vulgare|H
Marjoram||Origanum majorana|H
Thyme|Ajwain ke phool|Thymus vulgaris|H
Rosemary|Rusmary|Salvia rosmarinus|H
Sage||Salvia officinalis|H
Chia|Chia seeds|Salvia hispanica|H
Lavender||Lavandula angustifolia|H
French lavender||Lavandula stoechas|H
Lemon balm|Melissa|Melissa officinalis|H
Peppermint|Pudina|Mentha x piperita|H
Spearmint|Pudina|Mentha spicata|H
Catnip||Nepeta cataria|H
Thai basil||Ocimum basilicum var. thyrsiflora|H
Lemon basil|Nimbu tulsi|Ocimum x africanum|H
Rama tulsi||Ocimum tenuiflorum|H
Vana tulsi|Wild basil|Ocimum gratissimum|H
Ajwain|Carom,Indian borage,Patta ajwain,Cuban oregano|Coleus amboinicus|H
Fennel|Saunf,Badi saunf|Foeniculum vulgare|H
Cumin|Jeera,Zeera|Cuminum cyminum|H
Black cumin|Kalonji,Nigella|Nigella sativa|H
Mustard|Rai,Sarson|Brassica nigra|H
Cardamom|Elaichi,Chhoti elaichi|Elettaria cardamomum|H
Black cardamom|Badi elaichi|Amomum subulatum|H
Black pepper|Kali mirch|Piper nigrum|C
Betel leaf|Paan,Nagavalli|Piper betle|C
Long pepper|Pippali|Piper longum|C
Cinnamon|Dalchini|Cinnamomum verum|H
Bay leaf|Tej patta,Indian bay leaf|Cinnamomum tamala|H
Bay laurel|Sweet bay|Laurus nobilis|H
Clove|Laung,Lavang|Syzygium aromaticum|H
Nutmeg|Jaiphal,Javitri|Myristica fragrans|H
Allspice|Kabab chini|Pimenta dioica|H
Vanilla||Vanilla planifolia|C
Saffron|Kesar,Zafran|Crocus sativus|H
Mango ginger|Amba haldi|Curcuma amada|H
Galangal|Kulanjan|Alpinia galanga|H
Stevia|Meethi tulsi,Sweet leaf|Stevia rebaudiana|H
Ashwagandha|Indian ginseng|Withania somnifera|H
Brahmi|Bacopa|Bacopa monnieri|H
Gotu kola|Mandukaparni,Centella|Centella asiatica|H
Giloy|Guduchi,Amrita|Tinospora cordifolia|C
Neem|Nimba|Azadirachta indica|H
Shatavari|Wild asparagus|Asparagus racemosus|H
Insulin plant|Costus|Chamaecostus cuspidatus|H
Kalmegh|Andrographis,King of bitters|Andrographis paniculata|H
Adulsa|Vasaka,Malabar nut|Justicia adhatoda|H
Pathar chatta|Patharchur,Miracle leaf,Air plant|Kalanchoe pinnata|O
Bhringraj|False daisy|Eclipta prostrata|H
Henna|Mehendi,Mehndi|Lawsonia inermis|O
Vetiver|Khus,Khas|Chrysopogon zizanioides|H
Citronella|Java citronella|Cymbopogon winterianus|H
Chamomile|Babune ke phool|Matricaria chamomilla|H
Pandan|Kewda,Rampe,Screwpine|Pandanus amaryllifolius|H
Patchouli||Pogostemon cablin|H
Tea|Chai|Camellia sinensis|H
Coffee|Kaafi|Coffea arabica|H
Sunflower|Surajmukhi|Helianthus annuus|L
Zinnia||Zinnia elegans|L
Cosmos||Cosmos bipinnatus|L
Yellow cosmos|Sulphur cosmos|Cosmos sulphureus|L
Petunia||Petunia x atkinsiana|L
Dahlia||Dahlia pinnata|L
Gerbera|Barberton daisy|Gerbera jamesonii|L
Daisy|Common daisy|Bellis perennis|L
Shasta daisy||Leucanthemum x superbum|L
Gaillardia|Blanket flower|Gaillardia pulchella|L
Calendula|Pot marigold|Calendula officinalis|L
French marigold|Genda|Tagetes patula|L
Aster||Callistephus chinensis|L
Pansy||Viola x wittrockiana|L
Viola||Viola tricolor|L
Dianthus|Pinks,Sweet William|Dianthus chinensis|L
Carnation||Dianthus caryophyllus|L
Snapdragon|Dog flower|Antirrhinum majus|L
Phlox||Phlox drummondii|L
Verbena||Verbena x hybrida|L
Salvia|Scarlet sage|Salvia splendens|L
Celosia|Cockscomb,Murga phool|Celosia argentea|L
Gomphrena|Globe amaranth,Gul makhmal|Gomphrena globosa|L
Balsam|Gulmehendi,Garden balsam|Impatiens balsamina|L
Impatiens|Busy Lizzie|Impatiens walleriana|L
Nasturtium||Tropaeolum majus|L
Sweet pea||Lathyrus odoratus|C
Hollyhock|Gulkhaira|Alcea rosea|L
Larkspur||Consolida ajacis|L
Poppy|California poppy|Eschscholzia californica|L
Lupin||Lupinus polyphyllus|L
Cornflower|Bachelor's button|Centaurea cyanus|L
Alyssum|Sweet alyssum|Lobularia maritima|L
Candytuft||Iberis umbellata|L
Torenia|Wishbone flower|Torenia fournieri|L
Vinca|Sadabahar,Periwinkle|Catharanthus roseus|L
Ixora|Rangan,Jungle geranium|Ixora coccinea|L
Mussaenda||Mussaenda erythrophylla|L
Plumbago|Blue plumbago|Plumbago auriculata|L
Lantana|Raimuniya|Lantana camara|L
Pentas|Star cluster|Pentas lanceolata|L
Allamanda|Golden trumpet|Allamanda cathartica|C
Tecoma|Yellow bells|Tecoma stans|L
Oleander|Kaner,Kaneer|Nerium oleander|L
Yellow oleander|Peeli kaner|Cascabela thevetia|L
Frangipani|Champa,Plumeria|Plumeria rubra|L
Champak|Champa,Sonchampa|Magnolia champaca|L
Night jasmine|Parijat,Harsingar|Nyctanthes arbor-tristis|L
Mogra|Arabian jasmine|Jasminum sambac|L
Juhi|Jasmine|Jasminum auriculatum|C
Chameli|Spanish jasmine|Jasminum grandiflorum|C
Star jasmine|Confederate jasmine|Trachelospermum jasminoides|C
Night-blooming jasmine|Raat ki rani,Raat rani|Cestrum nocturnum|L
Madhumalti|Rangoon creeper|Combretum indicum|C
Chandni|Crape jasmine,Tagar|Tabernaemontana divaricata|L
Kamini|Orange jasmine,Murraya|Murraya paniculata|L
Gardenia|Gandharaj|Gardenia jasminoides|L
Tuberose|Rajnigandha|Agave amica|L
Lily|Asiatic lily|Lilium asiatic hybrids|L
Spider lily|Crinum|Crinum asiaticum|L
Rain lily|Zephyranthes|Zephyranthes candida|L
Amaryllis|Hippeastrum|Hippeastrum hybrids|L
Gladiolus||Gladiolus x hortulanus|L
Canna|Sarvajaya,Canna lily|Canna indica|L
Calla lily||Zantedeschia aethiopica|L
Peace lily|Spathiphyllum|Spathiphyllum wallisii|O
Tulip||Tulipa gesneriana|L
Daffodil|Narcissus,Nargis|Narcissus pseudonarcissus|L
Iris||Iris germanica|L
Orchid|Phalaenopsis,Moth orchid|Phalaenopsis spp.|L
Dendrobium orchid||Dendrobium spp.|L
Lotus|Kamal|Nelumbo nucifera|L
Water lily|Kumudini,Nymphaea|Nymphaea nouchali|L
Blue pea|Aparajita,Butterfly pea,Shankhpushpi|Clitoria ternatea|C
Morning glory||Ipomoea purpurea|C
Cypress vine|Kamalata,Star glory|Ipomoea quamoclit|C
Passion flower|Krishna kamal|Passiflora incarnata|C
Clematis||Clematis spp.|C
Honeysuckle||Lonicera japonica|C
Wisteria||Wisteria sinensis|C
Flame vine|Orange trumpet vine|Pyrostegia venusta|C
Garlic vine|Lehsun bel|Mansoa alliacea|C
Petrea|Sandpaper vine,Purple wreath|Petrea volubilis|C
Coral vine|Antigonon,Mexican creeper|Antigonon leptopus|C
Thunbergia|Black-eyed Susan vine|Thunbergia alata|C
Bleeding heart vine|Glory bower|Clerodendrum thomsoniae|C
Ivy|English ivy|Hedera helix|C
Creeping fig||Ficus pumila|C
Hoya|Wax plant|Hoya carnosa|C
Philodendron||Philodendron hederaceum|C
Syngonium|Arrowhead plant|Syngonium podophyllum|O
Monstera|Swiss cheese plant|Monstera deliciosa|O
Rubber plant|Rubber tree|Ficus elastica|O
Fiddle leaf fig||Ficus lyrata|O
Weeping fig|Ficus benjamina|Ficus benjamina|O
Banyan|Bargad,Vat|Ficus benghalensis|O
Peepal|Pipal,Sacred fig|Ficus religiosa|O
ZZ plant|Zamioculcas|Zamioculcas zamiifolia|O
Spider plant||Chlorophytum comosum|O
Jade plant|Crassula|Crassula ovata|O
Echeveria||Echeveria elegans|O
Haworthia||Haworthiopsis attenuata|O
Kalanchoe||Kalanchoe blossfeldiana|L
String of pearls||Curio rowleyanus|O
Cactus|Nagphani|Cactaceae|O
Christmas cactus||Schlumbergera bridgesii|L
Euphorbia|Crown of thorns|Euphorbia milii|L
Pencil cactus|Milk bush|Euphorbia tirucalli|O
Agave|Century plant|Agave americana|O
Yucca||Yucca elephantipes|O
Dracaena|Lucky bamboo|Dracaena sanderiana|O
Dracaena marginata|Dragon tree|Dracaena marginata|O
Corn plant|Dracaena fragrans|Dracaena fragrans|O
Cordyline|Ti plant|Cordyline fruticosa|O
Croton||Codiaeum variegatum|O
Aglaonema|Chinese evergreen|Aglaonema commutatum|O
Dieffenbachia|Dumb cane|Dieffenbachia seguine|O
Anthurium|Flamingo flower|Anthurium andraeanum|L
Calathea|Prayer plant|Goeppertia spp.|O
Maranta|Prayer plant|Maranta leuconeura|O
Fittonia|Nerve plant|Fittonia albivenis|O
Begonia||Begonia spp.|L
Coleus|Painted nettle|Coleus scutellarioides|O
Caladium|Angel wings|Caladium bicolor|O
Alocasia|Elephant ear|Alocasia macrorrhizos|O
Boston fern|Fern|Nephrolepis exaltata|O
Maidenhair fern||Adiantum capillus-veneris|O
Bird's nest fern||Asplenium nidus|O
Asparagus fern||Asparagus setaceus|O
Pothos|Money plant,Devil's ivy|Epipremnum aureum|C
Wandering Jew|Tradescantia|Tradescantia zebrina|O
Purple heart||Tradescantia pallida|O
Oyster plant|Rhoeo,Moses-in-the-cradle|Tradescantia spathacea|O
Peperomia||Peperomia obtusifolia|O
Pilea|Chinese money plant|Pilea peperomioides|O
Bromeliad||Bromeliaceae|O
Air plant|Tillandsia|Tillandsia spp.|O
Bamboo|Baans|Bambusa vulgaris|O
Bonsai||Various|O
Ponytail palm||Beaucarnea recurvata|O
Sago palm|Cycas|Cycas revoluta|O
Raphis palm|Lady palm|Rhapis excelsa|O
Bottle palm||Hyophorbe lagenicaulis|O
Fishtail palm||Caryota mitis|O
Kentia palm||Howea forsteriana|O
Golden cypress|Thuja,Morpankhi|Platycladus orientalis|O
Juniper||Juniperus chinensis|O
Song of India||Dracaena reflexa|O
Duranta|Golden dewdrop|Duranta erecta|O
Boxwood||Buxus sempervirens|O
Hamelia|Firebush|Hamelia patens|L
Ashoka|Ashok,Mast tree|Polyalthia longifolia|O
Sita ashoka|Ashoka tree|Saraca asoca|L
Gulmohar|Flame tree|Delonix regia|L
Amaltas|Golden shower,Indian laburnum|Cassia fistula|L
Kadamba|Kadam|Neolamarckia cadamba|L
Palash|Flame of the forest,Tesu|Butea monosperma|L
Jacaranda|Neeli gulmohar|Jacaranda mimosifolia|L
Bottlebrush||Callistemon citrinus|L
Kachnar|Orchid tree,Mountain ebony|Bauhinia variegata|L
Arjun|Arjuna|Terminalia arjuna|O
Sandalwood|Chandan|Santalum album|O
Teak|Sagwan|Tectona grandis|O
Shami|Khejri|Prosopis cineraria|O
Rudraksha||Elaeocarpus ganitrus|O
Paddy|Rice,Dhaan,Chawal|Oryza sativa|V
Wheat|Gehun|Triticum aestivum|V
Millet|Bajra,Pearl millet|Cenchrus americanus|V
Finger millet|Ragi,Nachni|Eleusine coracana|V
Sorghum|Jowar|Sorghum bicolor|V
Sugarcane|Ganna,Ikh|Saccharum officinarum|V
Cotton|Kapas|Gossypium hirsutum|O
Sesame|Til|Sesamum indicum|H
Flax|Alsi|Linum usitatissimum|H
Quinoa||Chenopodium quinoa|V
Lemon verbena||Aloysia citrodora|H
Hyssop||Hyssopus officinalis|H
Tarragon||Artemisia dracunculus|H
Wormwood|Davana,Afsanteen|Artemisia absinthium|H
Vietnamese coriander|Rau ram|Persicaria odorata|H
Culantro|Bandhaniya,Long coriander|Eryngium foetidum|H
Water chestnut|Singhara|Trapa natans|V
Lotus root|Kamal kakdi,Bhein|Nelumbo nucifera|V
Horseradish|Sahijan|Armoracia rusticana|V
Wasabi||Eutrema japonicum|V
Okra|Bhindi,Lady finger|Abelmoschus esculentus|V
Eggplant|Baingan,Brinjal,Aubergine|Solanum melongena|V
`;

export const PLANT_NAMES: NamedPlant[] = ROWS.trim()
  .split('\n')
  .map((row) => {
    const [name, aliases, scientific, kind] = row.split('|');
    return {
      name,
      aliases: aliases ? aliases.split(',').map((a) => a.trim()) : [],
      scientific,
      kind: KINDS[kind] ?? 'Ornamental',
    };
  });
