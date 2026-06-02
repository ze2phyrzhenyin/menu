# Au Gascon Menu Review Checklist

Generated from `data/au-gascon-menu.import.json`.

This checklist is for human menu review before any staging or production import. It is not legal, accounting, or allergen advice.

## Summary

- restaurant slug: `au-gascon`
- categories: 15
- items: 181
- TVA 10% items: 96
- TVA 20% items: 85
- English draft translations needing review: 181
- items with no inferred allergen: 71
- modeling / split rows needing review: 20
- alcohol items not using TVA 20%: 0
- non-alcohol items using TVA 20%: 0

## Category Totals

| key | French category | items | TVA 10% | TVA 20% | missing allergens |
| --- | --- | --- | --- | --- | --- |
| menus | Menus | 3 | 2 | 1 | 0 |
| starters | Nos entrees | 16 | 16 | 0 | 9 |
| mains | Nos plats | 19 | 18 | 1 | 16 |
| sides | Accompagnements | 6 | 6 | 0 | 6 |
| sauces | Sauces maison | 8 | 7 | 1 | 6 |
| fish | Nos poissons | 5 | 5 | 0 | 1 |
| burgers-kids | Hamburgers et menu enfant | 4 | 4 | 0 | 0 |
| desserts | Desserts | 11 | 9 | 2 | 5 |
| softs | Softs | 17 | 17 | 0 | 17 |
| mocktails | Mocktails | 6 | 6 | 0 | 6 |
| hot-drinks | La cafetteria | 6 | 6 | 0 | 5 |
| irish-coffee | Irish coffee | 2 | 0 | 2 | 0 |
| digestifs | Digestifs | 17 | 0 | 17 | 0 |
| wines-by-glass | Vin au verre 16cl | 11 | 0 | 11 | 0 |
| wines-bottles | Vins en bouteille | 50 | 0 | 50 | 0 |


## Required Manual Decisions

- [ ] Confirm all English draft translations.
- [ ] Confirm Chinese names and descriptions are aligned with the matching French source rows.
- [ ] Confirm every allergen assignment with restaurant staff.
- [ ] Confirm TVA 10% / 20% assignments with accounting before production.
- [ ] Confirm `Perrier 33cl` source price conflict; current import keeps `3,00€`.
- [ ] Confirm whether sides and sauces should remain standalone orderable items or become modifiers later.
- [ ] Confirm whether menu formulas are orderable items, informational items, or future bundle/modifier structures.
- [ ] Confirm no online payment, Stripe, POS, AI, loyalty, or delivery behavior is implied by this menu data.

## English Draft Translation Review

| sku | category | fr | zh | price | TVA |
| --- | --- | --- | --- | --- | --- |
| BURGERS-KIDS-HAMBUR-GERS | Hamburgers et menu enfant | Hambur’gers | 招牌汉堡 | 17,50 | TVA 10% |
| BURGERS-KIDS-CLASSIQUE | Hamburgers et menu enfant | Classique | 经典汉堡 | 16,50 | TVA 10% |
| BURGERS-KIDS-VEGETARIEN | Hamburgers et menu enfant | Végétarien | 素食汉堡 | 15,50 | TVA 10% |
| BURGERS-KIDS-MENU-ENFANT | Hamburgers et menu enfant | Menu enfant | 儿童餐 | 10 | TVA 10% |
| DESSERTS-CROUSTADE-DES-MOUSQUETAIRES | Desserts | Croustade des mousquetaires | Croustade des mousquetaires：苹果与西梅酥、香草冰淇淋、阿马尼亚克小杯 | 7,00 | TVA 20% |
| DESSERTS-COUPE-GASCONNE | Desserts | Coupe gasconne | 加斯科涅冰杯：阿马尼亚克浸西梅 | 5,50 | TVA 20% |
| DESSERTS-BABA-GASCON | Desserts | Baba Gascon | 加斯科涅 Baba 蛋糕 | 6,00 | TVA 10% |
| DESSERTS-CHEESECAKE | Desserts | Cheesecake | 芝士蛋糕 | 6,00 | TVA 10% |
| DESSERTS-FONDANT-AU-CHOCOLAT-ET-GLACE-VANILLE | Desserts | Fondant au chocolat et glace vanille | 巧克力熔岩蛋糕配香草冰淇淋 | 6,00 | TVA 10% |
| DESSERTS-PANNA-COTTA | Desserts | Panna cotta | 意式奶冻 | 4,50 | TVA 10% |
| DESSERTS-COUPE-DE-GLACES-OU-SORBETS | Desserts | Coupe de glaces ou sorbets | 冰淇淋或雪葩杯 | 5,00 | TVA 10% |
| DESSERTS-SOUFFLE-GLACE-AU-GRAND-MARNIER | Desserts | Soufflé glacé au Grand Marnier | Grand Marnier 冰冻舒芙蕾 | 7,00 | TVA 10% |
| DESSERTS-DESSERT-DU-MOMENT | Desserts | Dessert du moment | 当日甜品 | 4,50 | TVA 10% |
| DESSERTS-CAFE-GOURMAND | Desserts | Café gourmand | 美食咖啡 | 7,00 | TVA 10% |
| DESSERTS-THE-GOURMAND | Desserts | Thé gourmand | 美食茶 | 8,50 | TVA 10% |
| DIGESTIFS-ARMAGNAC-TARIQUET-VSOP-40-4CL | Digestifs | Armagnac Tariquet VSOP 40° 4cl | Armagnac Tariquet VSOP 40° 4cl | 5,00 | TVA 20% |
| DIGESTIFS-GET-27-17-9-6CL | Digestifs | Get 27 17,9° 6cl | Get 27 17,9° 6cl | 4,30 | TVA 20% |
| DIGESTIFS-GET-31-24-6CL | Digestifs | Get 31 24° 6cl | Get 31 24° 6cl | 4,50 | TVA 20% |
| DIGESTIFS-BAILEYS-17-6CL | Digestifs | Baileys 17° 6cl | Baileys 17° 6cl | 4,30 | TVA 20% |
| DIGESTIFS-MANZANA-18-6CL | Digestifs | Manzana 18° 6cl | Manzana 18° 6cl | 4,00 | TVA 20% |
| DIGESTIFS-DISARONNO-AMARETTO-28-6CL | Digestifs | Disaronno Amaretto 28° 6cl | Disaronno Amaretto 28° 6cl | 3,90 | TVA 20% |
| DIGESTIFS-COINTREAU-40-6CL | Digestifs | Cointreau 40° 6cl | Cointreau 40° 6cl | 5,30 | TVA 20% |
| DIGESTIFS-ST-FLORIAN-POIRE-WILLIAMS-40-5CL | Digestifs | St Florian Poire Williams 40° 5cl | St Florian Poire Williams 40° 5cl | 4,00 | TVA 20% |
| DIGESTIFS-ST-FLORIAN-PRUNE-40-5CL | Digestifs | St Florian Prune 40° 5cl | St Florian Prune 40° 5cl | 4,00 | TVA 20% |
| DIGESTIFS-LIMONCELLO-CELLINI-30-6CL | Digestifs | Limoncello Cellini 30° 6cl | Limoncello Cellini 30° 6cl | 4,90 | TVA 20% |
| DIGESTIFS-CALVADOS-40-6CL | Digestifs | Calvados 40° 6cl | Calvados 40° 6cl | 4,80 | TVA 20% |
| DIGESTIFS-JAMESON-40-6CL | Digestifs | Jameson 40° 6cl | Jameson 40° 6cl | 5,00 | TVA 20% |
| DIGESTIFS-JIM-BEAN-40-6CL | Digestifs | Jim Bean 40° 6cl | Jim Bean 40° 6cl | 5,00 | TVA 20% |
| DIGESTIFS-AKASHI-JAPONAIS-40-6CL | Digestifs | Akashi japonais 40° 6cl | Akashi japonais 40° 6cl | 5,00 | TVA 20% |
| DIGESTIFS-WOODFORD-43-2-6CL | Digestifs | Woodford 43,2° 6cl | Woodford 43,2° 6cl | 6,00 | TVA 20% |
| DIGESTIFS-DIPLOMATICO-RESERVA-40-4CL | Digestifs | Diplomatico Reserva 40° 4cl | Diplomatico Reserva 40° 4cl | 6,00 | TVA 20% |
| DIGESTIFS-HECHICERA-RESERVA-40-4CL | Digestifs | Hechicera Reserva 40° 4cl | Hechicera Reserva 40° 4cl | 6,00 | TVA 20% |
| FISH-SEICHE-A-LA-PLANCHA-EN-PERSILLADE-ENV-230G | Nos poissons | Seiche à la plancha en persillade env. 230g | 香蒜欧芹铁板墨鱼约 230g | 18,50 | TVA 10% |
| FISH-SAUMON-FRAIS-GRILLE-ENV-220G | Nos poissons | Saumon frais grillé env. 220g | 烤新鲜三文鱼约 220g | 17,50 | TVA 10% |
| FISH-DORADE-ROYALE-ENTIERE-GRILLEE-ENV-250G | Nos poissons | Dorade royale entière grillée env. 250g | 整条烤金头鲷约 250g | 18,90 | TVA 10% |
| FISH-TARTARE-DE-SAUMON-AVOCAT-ENV-220G | Nos poissons | Tartare de saumon avocat env. 220g | 三文鱼牛油果塔塔约 220g | 16,50 | TVA 10% |
| FISH-CABILLAUD-FRAIS-ROTI-ENV-200G | Nos poissons | Cabillaud frais rôti env. 200g | 烤新鲜鳕鱼约 200g | 18,10 | TVA 10% |
| HOT-DRINKS-CAFE | La cafetteria | Café | 咖啡 | 1,80 | TVA 10% |
| HOT-DRINKS-CAFE-ALLONGE | La cafetteria | Café allongé | 美式咖啡 | 1,80 | TVA 10% |
| HOT-DRINKS-CAFE-NOISETTE | La cafetteria | Café noisette | Noisette 咖啡 | 2,00 | TVA 10% |
| HOT-DRINKS-CAFE-DOUBLE | La cafetteria | Café double | 双份咖啡 | 2,50 | TVA 10% |
| HOT-DRINKS-THE-INFUSIONS | La cafetteria | Thé, infusions | 茶 / 花草茶 | 3,50 | TVA 10% |
| HOT-DRINKS-GRAND-CREME | La cafetteria | Grand crème | 大杯奶咖 | 3,50 | TVA 10% |
| IRISH-COFFEE-CAFE-GASCONNE | Irish coffee | Café Gasconne | Café Gasconne：阿马尼亚克、糖、浓缩咖啡、奶油 | 10,00 | TVA 20% |
| IRISH-COFFEE-IRISH | Irish coffee | Irish | Irish：威士忌、糖、浓缩咖啡、奶油 | 10,00 | TVA 20% |
| MAINS-CASSOULET-MAISON-DU-CHEF | Nos plats | Cassoulet maison du chef | 主厨自制卡苏莱焖豆：油封鸭与图卢兹香肠 | 21,50 | TVA 10% |
| MAINS-ENTRECOTE-GRILLEE-ENV-350G-SAUCE-POIVRE-VE | Nos plats | Entrecôte grillée env. 350g, sauce poivre vert | 烤肋眼牛排约 350g，青胡椒汁 | 24,00 | TVA 10% |
| MAINS-MAGRET-DE-CANARD-ENTIER-ENV-430G-SAUCE-MIE | Nos plats | Magret de canard entier env. 430g, sauce miel et thym (Maison Samaran) | 整份鸭胸约 430g，蜂蜜百里香汁（Maison Samaran） | 25,00 | TVA 10% |
| MAINS-MAGRET-DE-CANARD-ENTIER-ENV-430G-ROSSINI-S | Nos plats | Magret de canard entier env. 430g, Rossini sauce foie gras (Maison Samaran) | 罗斯尼式整份鸭胸约 430g，鸭肝汁（Maison Samaran） | 28,00 | TVA 10% |
| MAINS-1-2-MAGRET-GRILLE-ENV-210G-SAUCE-MIEL-ET-T | Nos plats | 1/2 magret grillé env. 210g, sauce miel et thym | 半份烤鸭胸约 210g，蜂蜜百里香汁 | 16,50 | TVA 10% |
| MAINS-FAUX-FILET-DE-B-UF-ENV-220G-SAUCE-POIVRE-V | Nos plats | Faux filet de bœuf env. 220g, sauce poivre vert | 西冷牛排约 220g，青胡椒汁 | 18,50 | TVA 10% |
| MAINS-FILET-DE-B-UF-ENV-190G-ROSSINI-SAUCE-FOIE- | Nos plats | Filet de bœuf env. 190g, Rossini sauce foie gras | 罗斯尼式牛菲力约 190g，鸭肝汁 | 25,50 | TVA 10% |
| MAINS-FILET-DE-B-UF-NATURE-ENV-190G | Nos plats | Filet de bœuf nature env. 190g | 原味牛菲力约 190g | 21,50 | TVA 10% |
| MAINS-SOURIS-D-AGNEAU-ENV-250G-SAUCE-MIEL-ET-THY | Nos plats | Souris d’agneau env. 250g, sauce miel et thym | 羊腱约 250g，蜂蜜百里香汁 | 19,50 | TVA 10% |
| MAINS-CONFIT-DE-CANARD-MAISON-SAUCE-MIEL-ET-THYM | Nos plats | Confit de canard maison, sauce miel et thym | 自制油封鸭，蜂蜜百里香汁 | 15,50 | TVA 10% |
| MAINS-CIVET-DE-CANARD-DU-CHEF-SAUCE-MARCHAND-DE- | Nos plats | Civet de canard du chef, sauce marchand de vin | 主厨红酒炖鸭，红酒商人汁 | 16,50 | TVA 20% |
| MAINS-CANARD-A-L-ORANGE | Nos plats | Canard à l’orange | 橙汁鸭 | 16,50 | TVA 10% |
| MAINS-AIGUILLETTES-DE-CANARD-GRILLEES-ENV-220G-S | Nos plats | Aiguillettes de canard grillées env. 220g, sauce miel et thym | 烤鸭柳约 220g，蜂蜜百里香汁 | 17,70 | TVA 10% |
| MAINS-SAUCISSES-DE-TOULOUSE-ENV-220G | Nos plats | Saucisses de Toulouse env. 220g | 图卢兹香肠约 220g | 16,50 | TVA 10% |
| MAINS-ONGLET-DE-B-UF-GRILLE-ENV-220G-SAUCE-POIVR | Nos plats | Onglet de bœuf grillé env. 220g, sauce poivre vert | 烤牛横膈膜排约 220g，青胡椒汁 | 17,50 | TVA 10% |
| MAINS-BAVETTE-D-ALOYAU-DE-B-UF-ENV-220G-SAUCE-RO | Nos plats | Bavette d’aloyau de bœuf env. 220g, sauce Roquefort AOP | 牛侧腹排约 220g，AOP 罗克福奶酪汁 | 17,50 | TVA 10% |
| MAINS-TARTARE-DE-B-UF-PREPARE-PAR-NOS-SOINS-ENV- | Nos plats | Tartare de bœuf préparé par nos soins env. 220g | 自制牛肉塔塔约 220g | 17,50 | TVA 10% |
| MAINS-RAVIOLIS-SUGGESTION-DU-CHEF | Nos plats | Raviolis suggestion du chef | 主厨推荐意式馄饨 | 14,50 | TVA 10% |
| MAINS-ASSIETTE-VEGETARIENNE | Nos plats | Assiette végétarienne | 素食拼盘：蔬菜、米饭、土豆焗菜、绿叶沙拉 | 15,50 | TVA 10% |
| MENUS-MENU-MARCIAC | Menus | Menu Marciac | Menu Marciac | 21 | TVA 10% |
| MENUS-MENU-AUCH | Menus | Menu Auch | Menu Auch | 29 | TVA 20% |
| MENUS-MENU-SACRE-COUP-DE-FOURCHETTE | Menus | Menu Sacré coup de fourchette | Menu Sacré coup de fourchette | 35 | TVA 10% |
| MOCKTAILS-VIRGIN-MOJITO-0-ALC-18CL | Mocktails | Virgin Mojito 0% alc. 18cl | Virgin Mojito 0% 18cl：薄荷、青柠、糖、气泡水 | 5,20 | TVA 10% |
| MOCKTAILS-VIRGIN-PINA-COLADA-0-ALC-18CL | Mocktails | Virgin piña colada 0% alc. 18cl | Virgin piña colada 0% 18cl：菠萝、椰子 | 6,20 | TVA 10% |
| MOCKTAILS-VIRGIN-MULE-0-ALC-18CL | Mocktails | Virgin Mule 0% alc. 18cl | Virgin Mule 0% 18cl：姜、青柠、蜂蜜、橙花水、气泡水 | 6,00 | TVA 10% |
| MOCKTAILS-VIRGIN-DOMINGUE-0-ALC-18CL | Mocktails | Virgin Domingue 0% alc. 18cl | Virgin Domingue 0% 18cl：百香果与杏汁、芒果姜糖浆 | 6,30 | TVA 10% |
| MOCKTAILS-MR-CHARLIE-0-ALC-18CL | Mocktails | Mr. Charlie 0% alc. 18cl | Mr. Charlie 0% 18cl：芒果、桃子、橙、菠萝汁 | 4,90 | TVA 10% |
| MOCKTAILS-SPRITZ-0-ALC-18CL | Mocktails | Spritz 0% alc. 18cl | Spritz 0% 18cl | 6,20 | TVA 10% |
| SAUCES-FOIE-GRAS-DE-CANARD | Sauces maison | Foie gras de canard | 鸭肝汁 | 4,10 | TVA 10% |
| SAUCES-ECHALOTES | Sauces maison | Échalotes | 葱香汁 | 2,60 | TVA 10% |
| SAUCES-AIOLI | Sauces maison | Aïoli | 蒜味蛋黄酱 | 1,00 | TVA 10% |
| SAUCES-POIVRE-VERT | Sauces maison | Poivre vert | 青胡椒汁 | 3,10 | TVA 10% |
| SAUCES-MIEL-ET-THYM | Sauces maison | Miel et thym | 蜂蜜百里香汁 | 2,70 | TVA 10% |
| SAUCES-ROQUEFORT-AOP | Sauces maison | Roquefort AOP | AOP 罗克福奶酪汁 | 3,00 | TVA 10% |
| SAUCES-MARCHAND-DE-VIN | Sauces maison | Marchand de vin | 红酒商人汁 | 2,10 | TVA 20% |
| SAUCES-ECHALOTES-CONFITES | Sauces maison | Échalotes confites | 油封小葱汁 | 2,30 | TVA 10% |
| SIDES-GRATIN-DE-POMME-DE-TERRE-MAISON | Accompagnements | Gratin de pomme de terre maison | 自制土豆焗菜 | 4,50 | TVA 10% |
| SIDES-RATATOUILLE-MAISON | Accompagnements | Ratatouille maison | 自制普罗旺斯炖菜 | 4,50 | TVA 10% |
| SIDES-FRITES-MAISON | Accompagnements | Frites maison | 自制薯条 | 4,50 | TVA 10% |
| SIDES-GRATIN-DE-POMME-DE-TERRE-MAISON-2 | Accompagnements | Gratin de pomme de terre maison (Nos accompagnements maison) | 自制土豆焗菜 (自制配菜) | 4,50 | TVA 10% |
| SIDES-RATATOUILLE-MAISON-2 | Accompagnements | Ratatouille maison (Nos accompagnements maison) | 自制普罗旺斯炖菜 (自制配菜) | 4,50 | TVA 10% |
| SIDES-FRITES-MAISON-2 | Accompagnements | Frites maison (Nos accompagnements maison) | 自制薯条 (自制配菜) | 4,50 | TVA 10% |
| SOFTS-EAU-MINERALE-VITTEL-100CL | Softs | Eau minérale Vittel 100cl | Vittel 矿泉水 100cl | 4,00 | TVA 10% |
| SOFTS-EAU-MINERALE-VITTEL-50CL | Softs | Eau minérale Vittel 50cl | Vittel 矿泉水 50cl | 2,80 | TVA 10% |
| SOFTS-SAN-PELLEGRINO-50CL | Softs | San Pellegrino 50cl | San Pellegrino 气泡水 50cl | 2,80 | TVA 10% |
| SOFTS-SAN-PELLEGRINO-100CL | Softs | San Pellegrino 100cl | San Pellegrino 气泡水 100cl | 4,00 | TVA 10% |
| SOFTS-PERRIER-33CL | Softs | Perrier 33cl | Perrier 33cl | 3,00 | TVA 10% |
| SOFTS-SCHWEPPES-TONIC-33CL | Softs | Schweppes Tonic 33cl | Schweppes Tonic 33cl | 3,20 | TVA 10% |
| SOFTS-COCA-COLA-33CL | Softs | Coca Cola 33cl | Coca Cola 33cl | 3,60 | TVA 10% |
| SOFTS-COCA-ZERO-33CL | Softs | Coca Zero 33cl | Coca Zero 33cl | 3,60 | TVA 10% |
| SOFTS-ORANGINA-33CL | Softs | Orangina 33cl | Orangina 33cl | 3,00 | TVA 10% |
| SOFTS-FUZETEA-SAVEUR-PECHE-25CL | Softs | Fuzetea saveur pêche 25cl | Fuzetea 桃味 25cl | 3,60 | TVA 10% |
| SOFTS-FANTA-25CL | Softs | Fanta 25cl | Fanta 25cl | 3,60 | TVA 10% |
| SOFTS-LIMONADE-SPRITE-CITRON-CITRON-VERT-25CL | Softs | Limonade Sprite citron / citron vert 25cl | Sprite 柠檬/青柠汽水 25cl | 3,60 | TVA 10% |
| SOFTS-GINGER-BEER-20CL | Softs | Ginger beer 20cl | Ginger beer 20cl | 5,00 | TVA 10% |
| SOFTS-RED-BULL-25CL | Softs | Red Bull 25cl | Red Bull 25cl | 5,00 | TVA 10% |
| SOFTS-SIROP-A-L-EAU | Softs | Sirop à l’eau | 水兑糖浆 | 1,30 | TVA 10% |
| SOFTS-DIABOLO | Softs | Diabolo | Diabolo 糖浆汽水 | 1,90 | TVA 10% |
| SOFTS-JUS-DE-FRUITS-25CL | Softs | Jus de fruits 25cl | 果汁 25cl | 3,50 | TVA 10% |
| STARTERS-FOIE-GRAS-DE-CANARD-MAISON-AU-TORCHON-ENV- | Nos entrees | Foie gras de canard maison au torchon env. 100g (Maison Samaran) | 自制冷制鸭肝约 100g（Maison Samaran） | 16,50 | TVA 10% |
| STARTERS-FOIE-FRAIS-POELE-SAUCE-AU-POIVRE-VERT-MAIS | Nos entrees | Foie frais poêlé, sauce au poivre vert (Maison Samaran) | 煎鲜鸭肝，青胡椒汁（Maison Samaran） | 16,50 | TVA 10% |
| STARTERS-ASSIETTE-GOURMANDE-GASCONNE | Nos entrees | Assiette Gourmande gasconne | 加斯科涅美食拼盘：鸭柳、鸭肝、鸭胸火腿、绿叶沙拉 | 16,50 | TVA 10% |
| STARTERS-12-ESCARGOTS-FARCIS | Nos entrees | 12 escargots farcis | 12 个酿蜗牛 | 13,50 | TVA 10% |
| STARTERS-SALADE-GASCONNE | Nos entrees | Salade gasconne | 加斯科涅沙拉：鸭肝、鸭胸火腿、核桃、绿叶沙拉 | 12,50 | TVA 10% |
| STARTERS-ASSIETTE-DE-JAMBON | Nos entrees | Assiette de jambon | 火腿拼盘：24 个月熟成 Serrano 火腿、鸭胸火腿 | 11,50 | TVA 10% |
| STARTERS-RILLETTES-DE-CANARD-MAISON | Nos entrees | Rillettes de canard maison | 自制鸭肉酱 | 9,50 | TVA 10% |
| STARTERS-SALADE-DE-GESIERS | Nos entrees | Salade de gésiers | 鸭胗沙拉：油封鸭胗、绿叶沙拉 | 8,00 | TVA 10% |
| STARTERS-TEMPURA-DE-GAMBAS-SAUCE-TOMATE | Nos entrees | Tempura de gambas, sauce tomate | 大虾天妇罗，番茄酱（3 只大虾） | 9,70 | TVA 10% |
| STARTERS-SALADE-OCEANE | Nos entrees | Salade Océane | 海洋沙拉：腌三文鱼、金枪鱼 Tataki、照烧汁、绿叶沙拉 | 9,80 | TVA 10% |
| STARTERS-SALADE-AU-CHEVRE | Nos entrees | Salade au chèvre | 山羊奶酪沙拉：山羊奶酪吐司、培根丁、绿叶沙拉 | 9,50 | TVA 10% |
| STARTERS-SALADE-GERSOISE | Nos entrees | Salade gersoise | Gersoise 沙拉：油封鸭胗、油封鸭、绿叶沙拉 | 9,50 | TVA 10% |
| STARTERS-SALADE-CESAR | Nos entrees | Salade César | 凯撒沙拉：炸鸡排、帕玛森奶酪、番茄、水煮蛋、蒜香面包丁、混合沙拉、凤尾鱼汁 | 14,50 | TVA 10% |
| STARTERS-UF-POCHE-POELEE-DE-CHAMPIGNONS-DE-PARIS-ET | Nos entrees | Œuf poché, poêlée de champignons de Paris et sauce foie gras ; lardons fumés, oignons frits crispy | 水波蛋，巴黎蘑菇炒菜与鸭肝汁；配烟熏培根、脆炸洋葱 | 9,30 | TVA 10% |
| STARTERS-SALADE-C-URS-DE-CANARD-EN-PERSILLADE | Nos entrees | Salade Cœurs de canard en persillade | 香蒜欧芹鸭心沙拉（8 个鸭心） | 12,50 | TVA 10% |
| STARTERS-FILET-DE-ROUGET-EN-PERSILLADE-ET-VIERGE-DE | Nos entrees | Filet de rouget en persillade et vierge de légumes env. 120g | 香蒜欧芹红鲻鱼柳配蔬菜莎莎，约 120g | 12,50 | TVA 10% |
| WINES-BOTTLES-AOC-LA-CLAPE-LES-PINEDES-CHATEAU-MARMORIER | Vins en bouteille | AOC La Clape-les Pinèdes “Château Marmorières” 2023 | AOC La Clape-les Pinèdes “Château Marmorières” 2023 | 19,50 | TVA 20% |
| WINES-BOTTLES-IGP-HORGELUS-COTE-DE-GASCOGNE-CLASSIC-2023 | Vins en bouteille | IGP Horgelus-Côte de Gascogne classic 2023 (Vins rouges 75cl) | IGP Horgelus-Côte de Gascogne classic 2023 (红葡萄酒 75cl：地区酒) | 19,90 | TVA 20% |
| WINES-BOTTLES-AOP-PIC-SAINT-LOUP-LA-BASTIDE-PEYRA-2023 | Vins en bouteille | AOP Pic Saint Loup La Bastide Peyra 2023 | AOP Pic Saint Loup La Bastide Peyra 2023 | 29,80 | TVA 20% |
| WINES-BOTTLES-AOC-CAHORS-CHATEAU-PINERAIE-2021 | Vins en bouteille | AOC Cahors “Château Pineraie” 2021 | AOC Cahors “Château Pineraie” 2021 | 25,50 | TVA 20% |
| WINES-BOTTLES-AOP-MINERVOIS-HELEDUS-DOMAINE-PIERRE-FIL-2 | Vins en bouteille | AOP Minervois-Heledus-Domaine Pierre Fil 2022 | AOP Minervois-Heledus-Domaine Pierre Fil 2022 | 25,10 | TVA 20% |
| WINES-BOTTLES-AOP-VILLA-BYS-2020-DOMAINE-MONT-D-ORAAS-PY | Vins en bouteille | AOP Villa Bys 2020 Domaine Mont D’oraàs Pyrénées Atlantiques | AOP Villa Bys 2020 Domaine Mont D’oraàs Pyrénées Atlantiques | 48,90 | TVA 20% |
| WINES-BOTTLES-AOP-HOUNTAS-2020-DOMAINE-MONT-D-ORAAS-PYRE | Vins en bouteille | AOP Hountas 2020 Domaine Mont D’oraàs Pyrénées Atlantiques | AOP Hountas 2020 Domaine Mont D’oraàs Pyrénées Atlantiques | 33,90 | TVA 20% |
| WINES-BOTTLES-AOP-CAHORS-CHATEAU-DE-FLORE-2022 | Vins en bouteille | AOP Cahors-Château de Flore 2022 | AOP Cahors-Château de Flore 2022 | 24,60 | TVA 20% |
| WINES-BOTTLES-AOP-FRONTON-CHATEAU-PLAISANCE-BIO-2021 | Vins en bouteille | AOP Fronton-Château Plaisance Bio 2021 (Vins rouges 75cl) | AOP Fronton-Château Plaisance Bio 2021 (红葡萄酒 75cl：地区酒) | 24,30 | TVA 20% |
| WINES-BOTTLES-AOC-GAILLAC-DOMAINE-DE-LABARTHE-BIO-2020 | Vins en bouteille | AOC Gaillac-Domaine de Labarthe Bio 2020 | AOC Gaillac-Domaine de Labarthe Bio 2020 | 21,90 | TVA 20% |
| WINES-BOTTLES-AOC-L-AIME-CHAI-DOMAINE-MOUTHES-LE-BIHAN-B | Vins en bouteille | AOC L’aime Chai-Domaine Mouthes le Bihan Bio 2019 | AOC L’aime Chai-Domaine Mouthes le Bihan Bio 2019 | 21,10 | TVA 20% |
| WINES-BOTTLES-AOP-FITOU-LES-MILLE-ET-UNE-PARCELLES-2021 | Vins en bouteille | AOP Fitou les Mille et une Parcelles 2021 | AOP Fitou les Mille et une Parcelles 2021 | 19,90 | TVA 20% |
| WINES-BOTTLES-AOP-MADIRAN-MEINJARRE-DOMAINE-CHATEAU-D-AL | Vins en bouteille | AOP Madiran Meinjarre-Domaine Château d’Alain Baument 2020 | AOP Madiran Meinjarre-Domaine Château d’Alain Baument 2020 | 19,10 | TVA 20% |
| WINES-BOTTLES-AOC-CORBIERES-VIEILLES-VIGNES-CHATEAU-ETAN | Vins en bouteille | AOC Corbières Vieilles Vignes-Château Étang des Colombes 2022 | AOC Corbières Vieilles Vignes-Château Étang des Colombes 2022 | 19,20 | TVA 20% |
| WINES-BOTTLES-IGP-TARANI-MILLESIME-COMTE-TOLOSAN-2023 | Vins en bouteille | IGP Tarani Millésime comté Tolosan 2023 | IGP Tarani Millésime comté Tolosan 2023 | 17,90 | TVA 20% |
| WINES-BOTTLES-AOP-GRAVES-CHATEAU-RESPIDE-2022 | Vins en bouteille | AOP Graves-Château Respide 2022 | AOP Graves-Château Respide 2022 | 29,30 | TVA 20% |
| WINES-BOTTLES-AOP-PESSAC-LEOGNAN-LES-TERRASSES-DE-LAGARD | Vins en bouteille | AOP Pessac Léognan “Les Terrasses de Lagarde” 2018 | AOP Pessac Léognan “Les Terrasses de Lagarde” 2018 | 40,70 | TVA 20% |
| WINES-BOTTLES-AOP-HAUT-MEDOC-LA-CROIX-DE-DOMPIERRE-CHATE | Vins en bouteille | AOP Haut Médoc “La Croix de Dompierre” Château Dompierre 2019 | AOP Haut Médoc “La Croix de Dompierre” Château Dompierre 2019 | 45,10 | TVA 20% |
| WINES-BOTTLES-AOP-SAINT-JULIEN-SARGET-DE-GRUAUD-LAROSE-2 | Vins en bouteille | AOP Saint Julien “Sarget de Gruaud Larose” 2019 | AOP Saint Julien “Sarget de Gruaud Larose” 2019 | 80,30 | TVA 20% |
| WINES-BOTTLES-AOP-MARGAUX-AURORE-DE-DAUZAC-CHATEAU-DAUZA | Vins en bouteille | AOP Margaux Aurore de Dauzac “Château Dauzac” 2017 | AOP Margaux Aurore de Dauzac “Château Dauzac” 2017 | 65,70 | TVA 20% |
| WINES-BOTTLES-AOP-SAINT-JOSEPH-DOMAINE-COURBIS-2024 | Vins en bouteille | AOP Saint Joseph “Domaine Courbis” 2024 | AOP Saint Joseph “Domaine Courbis” 2024 | 36,90 | TVA 20% |
| WINES-BOTTLES-AOP-COTES-DU-RHONE-SAINT-ESPRIT-DELAS-FRER | Vins en bouteille | AOP Côtes du Rhône “Saint Esprit” Delas Frères 2022 | AOP Côtes du Rhône “Saint Esprit” Delas Frères 2022 | 20,30 | TVA 20% |
| WINES-BOTTLES-AOP-CROZES-HERMITAGES-DOMAINE-DES-GRANDS-C | Vins en bouteille | AOP Crozes Hermitages Domaine des Grands Chemins Delas Frères 2021 | AOP Crozes Hermitages Domaine des Grands Chemins Delas Frères 2021 | 40,10 | TVA 20% |
| WINES-BOTTLES-AOP-CHATEAUNEUF-DU-PAPE-DOMAINE-BEAURENARD | Vins en bouteille | AOP Châteauneuf-du-Pape Domaine Beaurenard 2021 | AOP Châteauneuf-du-Pape Domaine Beaurenard 2021 | 88,90 | TVA 20% |
| WINES-BOTTLES-AOP-BOURGUEIL-VIEILLES-VIGNES-2021 | Vins en bouteille | AOP Bourgueil Vieilles Vignes 2021 | AOP Bourgueil Vieilles Vignes 2021 | 29,90 | TVA 20% |
| WINES-BOTTLES-AOP-SAUMUR-DOMAINE-LAVIGNE-2023 | Vins en bouteille | AOP Saumur Domaine Lavigne 2023 | AOP Saumur Domaine Lavigne 2023 | 22,50 | TVA 20% |
| WINES-BOTTLES-AOP-MORGON-GRAND-CRAS-CHATEAU-DE-PIZAY-202 | Vins en bouteille | AOP Morgon “Grand Cras” Château de Pizay 2023 | AOP Morgon “Grand Cras” Château de Pizay 2023 | 35,60 | TVA 20% |
| WINES-BOTTLES-AOP-BROUILLY-CHATEAU-DE-SAINT-LAGER-2023 | Vins en bouteille | AOP Brouilly Château de Saint Lager 2023 | AOP Brouilly Château de Saint Lager 2023 | 29,50 | TVA 20% |
| WINES-BOTTLES-AOP-BOURGOGNE-DOMAINE-LES-VIGNES-DE-SAINT- | Vins en bouteille | AOP Bourgogne Domaine Les Vignes de Saint Germain 2023 | AOP Bourgogne Domaine Les Vignes de Saint Germain 2023 | 33,80 | TVA 20% |
| WINES-BOTTLES-AOP-GIVRY-LES-DRACY-DOMAINE-SARRAZIN-ET-FI | Vins en bouteille | AOP Givry “Les Dracy” Domaine Sarrazin et Fils 2023 | AOP Givry “Les Dracy” Domaine Sarrazin et Fils 2023 | 50,30 | TVA 20% |
| WINES-BOTTLES-AOP-POMMARD-DOMAINE-BERTHELEMOT-2022 | Vins en bouteille | AOP Pommard “Domaine Berthelemot” 2022 | AOP Pommard “Domaine Berthelemot” 2022 | 90,10 | TVA 20% |
| WINES-BOTTLES-AOC-LA-CLAPE-CHATEAU-MARMORIERES-2022 | Vins en bouteille | AOC La Clape Château Marmorières 2022 (Vins rouges 37,5cl) | AOC La Clape Château Marmorières 2022 (红葡萄酒 37,5cl) | 12,50 | TVA 20% |
| WINES-BOTTLES-AOP-FRONTON-CHATEAU-BELLEVUE-LA-FORET-2021 | Vins en bouteille | AOP Fronton Château Bellevue la Forêt 2021 | AOP Fronton Château Bellevue la Forêt 2021 | 12,50 | TVA 20% |
| WINES-BOTTLES-AOC-GAILLAC-DOMAINE-DE-LABARTHE-BIO-2020-2 | Vins en bouteille | AOC Gaillac Domaine de Labarthe Bio 2020 | AOC Gaillac Domaine de Labarthe Bio 2020 | 12,50 | TVA 20% |
| WINES-BOTTLES-LA-CLAPE-CHATEAU-MARMORIERES-2023 | Vins en bouteille | La Clape Château Marmorières 2023 | La Clape Château Marmorières 2023 | 12,50 | TVA 20% |
| WINES-BOTTLES-AOC-CAHORS-CHATEAU-PINERAIE-2021-2 | Vins en bouteille | AOC Cahors-Château Pineraie 2021 (Vins rouges 50cl) | AOC Cahors-Château Pineraie 2021 (红葡萄酒 50cl) | 17,80 | TVA 20% |
| WINES-BOTTLES-AOC-LA-CLAPE-CHATEAU-MARMORIERES-2023 | Vins en bouteille | AOC La Clape Château Marmorières 2023 (Vins rouges 50cl) | AOC La Clape Château Marmorières 2023 (红葡萄酒 50cl) | 15,60 | TVA 20% |
| WINES-BOTTLES-IGP-HORGELUS-COTE-DE-GASCOGNE-CLASSIC-2023-2 | Vins en bouteille | IGP Horgelus-Côte de Gascogne classic 2023 (Vins blancs secs 75cl) | IGP Horgelus-Côte de Gascogne classic 2023 (干白葡萄酒 75cl) | 21,20 | TVA 20% |
| WINES-BOTTLES-AOC-LA-CLAPE-CHATEAU-MARMORIERES-2023-2 | Vins en bouteille | AOC La Clape “Château Marmorières” 2023 | AOC La Clape “Château Marmorières” 2023 | 21,10 | TVA 20% |
| WINES-BOTTLES-AOC-GRAVES-CHATEAU-RESPIDE-2023 | Vins en bouteille | AOC Graves “Château Respide” 2023 | AOC Graves “Château Respide” 2023 | 29,30 | TVA 20% |
| WINES-BOTTLES-AOC-CHABLIS-DOMAINE-SERVIN-2023 | Vins en bouteille | AOC Chablis “Domaine Servin” 2023 | AOC Chablis “Domaine Servin” 2023 | 36,80 | TVA 20% |
| WINES-BOTTLES-AOC-SAINT-JOSEPH-DOMAINE-COURBIS-2023 | Vins en bouteille | AOC Saint Joseph “Domaine Courbis” 2023 | AOC Saint Joseph “Domaine Courbis” 2023 | 36,40 | TVA 20% |
| WINES-BOTTLES-AOC-SANCERRE-GRANDE-RESERVE-DOMAINE-BOURGE | Vins en bouteille | AOC Sancerre “Grande Réserve” Domaine Bourgeois 2023 Bio | AOC Sancerre “Grande Réserve” Domaine Bourgeois 2023 Bio | 39,90 | TVA 20% |
| WINES-BOTTLES-AOC-ANJOU-LA-CROISEE-DES-CHEMINS-DOMAINE-M | Vins en bouteille | AOC Anjou “La Croisée des chemins” Domaine Montgilet 2023 | AOC Anjou “La Croisée des chemins” Domaine Montgilet 2023 | 27,10 | TVA 20% |
| WINES-BOTTLES-IGP-HORGELUS-COTE-DE-GASCOGNE-CLASSIC-2023-3 | Vins en bouteille | IGP Horgelus-Côte de Gascogne classic 2023 (Vins moelleux 75cl) | IGP Horgelus-Côte de Gascogne classic 2023 (甜白葡萄酒 75cl) | 21,70 | TVA 20% |
| WINES-BOTTLES-AOC-LA-CLAPE-CHATEAU-MARMORIERES-2023-3 | Vins en bouteille | AOC La Clape Château Marmorières 2023 (Vins moelleux 75cl) | AOC La Clape Château Marmorières 2023 (甜白葡萄酒 75cl) | 21,70 | TVA 20% |
| WINES-BOTTLES-AOC-GAILLAC-DOMAINE-DE-LABARTHE-BIO-2023 | Vins en bouteille | AOC Gaillac Domaine de Labarthe Bio 2023 | AOC Gaillac Domaine de Labarthe Bio 2023 | 22,10 | TVA 20% |
| WINES-BOTTLES-IGP-HORGELUS-COTE-DE-GASCOGNE-CLASSIC-2024 | Vins en bouteille | IGP Horgelus-Côte de Gascogne classic 2024 (Vins rosés 75cl) | IGP Horgelus-Côte de Gascogne classic 2024 (桃红葡萄酒 75cl) | 21,10 | TVA 20% |
| WINES-BOTTLES-AOC-LA-CLAPE-CHATEAU-MARMORIERES-2023-4 | Vins en bouteille | AOC La Clape Château Marmorières 2023 (Vins rosés 75cl) | AOC La Clape Château Marmorières 2023 (桃红葡萄酒 75cl) | 21,10 | TVA 20% |
| WINES-BOTTLES-IGP-TARANI-MILLESIME-COMTE-TOLOSAN-2022 | Vins en bouteille | IGP Tarani Millésime comté Tolosan 2022 | IGP Tarani Millésime comté Tolosan 2022 | 17,20 | TVA 20% |
| WINES-BY-GLASS-IGP-HORGELUS-COTE-DE-GASCOGNE-CLASSIC-2023 | Vin au verre 16cl | IGP Horgelus-Côte de Gascogne classic 2023 | IGP Horgelus-Côte de Gascogne classic 2023 | 5,00 | TVA 20% |
| WINES-BY-GLASS-AOC-LA-CLAPE-CHATEAU-MARMORIERES-2022 | Vin au verre 16cl | AOC La Clape Château Marmorières 2022 | AOC La Clape Château Marmorières 2022 | 5,00 | TVA 20% |
| WINES-BY-GLASS-AOP-FRONTON-CHATEAU-PLAISANCE-BIO-2021 | Vin au verre 16cl | AOP Fronton-Château Plaisance Bio 2021 | AOP Fronton-Château Plaisance Bio 2021 | 5,50 | TVA 20% |
| WINES-BY-GLASS-AOC-CAHORS-CHATEAU-PINERAIE-2021 | Vin au verre 16cl | AOC Cahors-Château Pineraie 2021 | AOC Cahors-Château Pineraie 2021 | 5,50 | TVA 20% |
| WINES-BY-GLASS-AOP-PIC-SAINT-LOUP-HAUT-LIROU-2023 | Vin au verre 16cl | AOP Pic Saint Loup-Haut Lirou 2023 | AOP Pic Saint Loup-Haut Lirou 2023 | 6,50 | TVA 20% |
| WINES-BY-GLASS-IGP-HORGELUS-COTE-DE-GASCOGNE-CLASSIC-2023-2 | Vin au verre 16cl | IGP Horgelus-Côte de Gascogne classic 2023 (Verre de blanc sec) | IGP Horgelus-Côte de Gascogne classic 2023 (干白葡萄酒) | 5,00 | TVA 20% |
| WINES-BY-GLASS-AOC-LA-CLAPE-CHATEAU-MARMORIERES-2023 | Vin au verre 16cl | AOC La Clape Château Marmorières 2023 | AOC La Clape Château Marmorières 2023 | 5,00 | TVA 20% |
| WINES-BY-GLASS-IGP-HORGELUS-COTE-DE-GASCOGNE-CLASSIC-2023-3 | Vin au verre 16cl | IGP Horgelus-Côte de Gascogne classic 2023 (Verre de blanc moelleux) | IGP Horgelus-Côte de Gascogne classic 2023 (甜白葡萄酒) | 5,00 | TVA 20% |
| WINES-BY-GLASS-AOC-LA-CLAPE-CHATEAU-MARMORIERES-2023-2 | Vin au verre 16cl | AOC La Clape Château Marmorières 2023 (Verre de blanc moelleux) | AOC La Clape Château Marmorières 2023 (甜白葡萄酒) | 5,00 | TVA 20% |
| WINES-BY-GLASS-IGP-HORGELUS-COTE-DE-GASCOGNE-CLASSIC-2024 | Vin au verre 16cl | IGP Horgelus-Côte de Gascogne classic 2024 | IGP Horgelus-Côte de Gascogne classic 2024 | 5,00 | TVA 20% |
| WINES-BY-GLASS-AOC-LA-CLAPE-CHATEAU-MARMORIERES-2023-3 | Vin au verre 16cl | AOC La Clape Château Marmorières 2023 (Verre de rosé) | AOC La Clape Château Marmorières 2023 (桃红葡萄酒) | 5,00 | TVA 20% |


## Missing Allergen Review

| sku | category | fr | zh | price | TVA |
| --- | --- | --- | --- | --- | --- |
| DESSERTS-CHEESECAKE | Desserts | Cheesecake | 芝士蛋糕 | 6,00 | TVA 10% |
| DESSERTS-PANNA-COTTA | Desserts | Panna cotta | 意式奶冻 | 4,50 | TVA 10% |
| DESSERTS-DESSERT-DU-MOMENT | Desserts | Dessert du moment | 当日甜品 | 4,50 | TVA 10% |
| DESSERTS-CAFE-GOURMAND | Desserts | Café gourmand | 美食咖啡 | 7,00 | TVA 10% |
| DESSERTS-THE-GOURMAND | Desserts | Thé gourmand | 美食茶 | 8,50 | TVA 10% |
| FISH-SEICHE-A-LA-PLANCHA-EN-PERSILLADE-ENV-230G | Nos poissons | Seiche à la plancha en persillade env. 230g | 香蒜欧芹铁板墨鱼约 230g | 18,50 | TVA 10% |
| HOT-DRINKS-CAFE | La cafetteria | Café | 咖啡 | 1,80 | TVA 10% |
| HOT-DRINKS-CAFE-ALLONGE | La cafetteria | Café allongé | 美式咖啡 | 1,80 | TVA 10% |
| HOT-DRINKS-CAFE-NOISETTE | La cafetteria | Café noisette | Noisette 咖啡 | 2,00 | TVA 10% |
| HOT-DRINKS-CAFE-DOUBLE | La cafetteria | Café double | 双份咖啡 | 2,50 | TVA 10% |
| HOT-DRINKS-THE-INFUSIONS | La cafetteria | Thé, infusions | 茶 / 花草茶 | 3,50 | TVA 10% |
| MAINS-CASSOULET-MAISON-DU-CHEF | Nos plats | Cassoulet maison du chef | 主厨自制卡苏莱焖豆：油封鸭与图卢兹香肠 | 21,50 | TVA 10% |
| MAINS-ENTRECOTE-GRILLEE-ENV-350G-SAUCE-POIVRE-VE | Nos plats | Entrecôte grillée env. 350g, sauce poivre vert | 烤肋眼牛排约 350g，青胡椒汁 | 24,00 | TVA 10% |
| MAINS-MAGRET-DE-CANARD-ENTIER-ENV-430G-SAUCE-MIE | Nos plats | Magret de canard entier env. 430g, sauce miel et thym (Maison Samaran) | 整份鸭胸约 430g，蜂蜜百里香汁（Maison Samaran） | 25,00 | TVA 10% |
| MAINS-MAGRET-DE-CANARD-ENTIER-ENV-430G-ROSSINI-S | Nos plats | Magret de canard entier env. 430g, Rossini sauce foie gras (Maison Samaran) | 罗斯尼式整份鸭胸约 430g，鸭肝汁（Maison Samaran） | 28,00 | TVA 10% |
| MAINS-1-2-MAGRET-GRILLE-ENV-210G-SAUCE-MIEL-ET-T | Nos plats | 1/2 magret grillé env. 210g, sauce miel et thym | 半份烤鸭胸约 210g，蜂蜜百里香汁 | 16,50 | TVA 10% |
| MAINS-FAUX-FILET-DE-B-UF-ENV-220G-SAUCE-POIVRE-V | Nos plats | Faux filet de bœuf env. 220g, sauce poivre vert | 西冷牛排约 220g，青胡椒汁 | 18,50 | TVA 10% |
| MAINS-FILET-DE-B-UF-ENV-190G-ROSSINI-SAUCE-FOIE- | Nos plats | Filet de bœuf env. 190g, Rossini sauce foie gras | 罗斯尼式牛菲力约 190g，鸭肝汁 | 25,50 | TVA 10% |
| MAINS-FILET-DE-B-UF-NATURE-ENV-190G | Nos plats | Filet de bœuf nature env. 190g | 原味牛菲力约 190g | 21,50 | TVA 10% |
| MAINS-SOURIS-D-AGNEAU-ENV-250G-SAUCE-MIEL-ET-THY | Nos plats | Souris d’agneau env. 250g, sauce miel et thym | 羊腱约 250g，蜂蜜百里香汁 | 19,50 | TVA 10% |
| MAINS-CONFIT-DE-CANARD-MAISON-SAUCE-MIEL-ET-THYM | Nos plats | Confit de canard maison, sauce miel et thym | 自制油封鸭，蜂蜜百里香汁 | 15,50 | TVA 10% |
| MAINS-CANARD-A-L-ORANGE | Nos plats | Canard à l’orange | 橙汁鸭 | 16,50 | TVA 10% |
| MAINS-AIGUILLETTES-DE-CANARD-GRILLEES-ENV-220G-S | Nos plats | Aiguillettes de canard grillées env. 220g, sauce miel et thym | 烤鸭柳约 220g，蜂蜜百里香汁 | 17,70 | TVA 10% |
| MAINS-SAUCISSES-DE-TOULOUSE-ENV-220G | Nos plats | Saucisses de Toulouse env. 220g | 图卢兹香肠约 220g | 16,50 | TVA 10% |
| MAINS-ONGLET-DE-B-UF-GRILLE-ENV-220G-SAUCE-POIVR | Nos plats | Onglet de bœuf grillé env. 220g, sauce poivre vert | 烤牛横膈膜排约 220g，青胡椒汁 | 17,50 | TVA 10% |
| MAINS-TARTARE-DE-B-UF-PREPARE-PAR-NOS-SOINS-ENV- | Nos plats | Tartare de bœuf préparé par nos soins env. 220g | 自制牛肉塔塔约 220g | 17,50 | TVA 10% |
| MAINS-ASSIETTE-VEGETARIENNE | Nos plats | Assiette végétarienne | 素食拼盘：蔬菜、米饭、土豆焗菜、绿叶沙拉 | 15,50 | TVA 10% |
| MOCKTAILS-VIRGIN-MOJITO-0-ALC-18CL | Mocktails | Virgin Mojito 0% alc. 18cl | Virgin Mojito 0% 18cl：薄荷、青柠、糖、气泡水 | 5,20 | TVA 10% |
| MOCKTAILS-VIRGIN-PINA-COLADA-0-ALC-18CL | Mocktails | Virgin piña colada 0% alc. 18cl | Virgin piña colada 0% 18cl：菠萝、椰子 | 6,20 | TVA 10% |
| MOCKTAILS-VIRGIN-MULE-0-ALC-18CL | Mocktails | Virgin Mule 0% alc. 18cl | Virgin Mule 0% 18cl：姜、青柠、蜂蜜、橙花水、气泡水 | 6,00 | TVA 10% |
| MOCKTAILS-VIRGIN-DOMINGUE-0-ALC-18CL | Mocktails | Virgin Domingue 0% alc. 18cl | Virgin Domingue 0% 18cl：百香果与杏汁、芒果姜糖浆 | 6,30 | TVA 10% |
| MOCKTAILS-MR-CHARLIE-0-ALC-18CL | Mocktails | Mr. Charlie 0% alc. 18cl | Mr. Charlie 0% 18cl：芒果、桃子、橙、菠萝汁 | 4,90 | TVA 10% |
| MOCKTAILS-SPRITZ-0-ALC-18CL | Mocktails | Spritz 0% alc. 18cl | Spritz 0% 18cl | 6,20 | TVA 10% |
| SAUCES-FOIE-GRAS-DE-CANARD | Sauces maison | Foie gras de canard | 鸭肝汁 | 4,10 | TVA 10% |
| SAUCES-ECHALOTES | Sauces maison | Échalotes | 葱香汁 | 2,60 | TVA 10% |
| SAUCES-AIOLI | Sauces maison | Aïoli | 蒜味蛋黄酱 | 1,00 | TVA 10% |
| SAUCES-POIVRE-VERT | Sauces maison | Poivre vert | 青胡椒汁 | 3,10 | TVA 10% |
| SAUCES-MIEL-ET-THYM | Sauces maison | Miel et thym | 蜂蜜百里香汁 | 2,70 | TVA 10% |
| SAUCES-ECHALOTES-CONFITES | Sauces maison | Échalotes confites | 油封小葱汁 | 2,30 | TVA 10% |
| SIDES-GRATIN-DE-POMME-DE-TERRE-MAISON | Accompagnements | Gratin de pomme de terre maison | 自制土豆焗菜 | 4,50 | TVA 10% |
| SIDES-RATATOUILLE-MAISON | Accompagnements | Ratatouille maison | 自制普罗旺斯炖菜 | 4,50 | TVA 10% |
| SIDES-FRITES-MAISON | Accompagnements | Frites maison | 自制薯条 | 4,50 | TVA 10% |
| SIDES-GRATIN-DE-POMME-DE-TERRE-MAISON-2 | Accompagnements | Gratin de pomme de terre maison (Nos accompagnements maison) | 自制土豆焗菜 (自制配菜) | 4,50 | TVA 10% |
| SIDES-RATATOUILLE-MAISON-2 | Accompagnements | Ratatouille maison (Nos accompagnements maison) | 自制普罗旺斯炖菜 (自制配菜) | 4,50 | TVA 10% |
| SIDES-FRITES-MAISON-2 | Accompagnements | Frites maison (Nos accompagnements maison) | 自制薯条 (自制配菜) | 4,50 | TVA 10% |
| SOFTS-EAU-MINERALE-VITTEL-100CL | Softs | Eau minérale Vittel 100cl | Vittel 矿泉水 100cl | 4,00 | TVA 10% |
| SOFTS-EAU-MINERALE-VITTEL-50CL | Softs | Eau minérale Vittel 50cl | Vittel 矿泉水 50cl | 2,80 | TVA 10% |
| SOFTS-SAN-PELLEGRINO-50CL | Softs | San Pellegrino 50cl | San Pellegrino 气泡水 50cl | 2,80 | TVA 10% |
| SOFTS-SAN-PELLEGRINO-100CL | Softs | San Pellegrino 100cl | San Pellegrino 气泡水 100cl | 4,00 | TVA 10% |
| SOFTS-PERRIER-33CL | Softs | Perrier 33cl | Perrier 33cl | 3,00 | TVA 10% |
| SOFTS-SCHWEPPES-TONIC-33CL | Softs | Schweppes Tonic 33cl | Schweppes Tonic 33cl | 3,20 | TVA 10% |
| SOFTS-COCA-COLA-33CL | Softs | Coca Cola 33cl | Coca Cola 33cl | 3,60 | TVA 10% |
| SOFTS-COCA-ZERO-33CL | Softs | Coca Zero 33cl | Coca Zero 33cl | 3,60 | TVA 10% |
| SOFTS-ORANGINA-33CL | Softs | Orangina 33cl | Orangina 33cl | 3,00 | TVA 10% |
| SOFTS-FUZETEA-SAVEUR-PECHE-25CL | Softs | Fuzetea saveur pêche 25cl | Fuzetea 桃味 25cl | 3,60 | TVA 10% |
| SOFTS-FANTA-25CL | Softs | Fanta 25cl | Fanta 25cl | 3,60 | TVA 10% |
| SOFTS-LIMONADE-SPRITE-CITRON-CITRON-VERT-25CL | Softs | Limonade Sprite citron / citron vert 25cl | Sprite 柠檬/青柠汽水 25cl | 3,60 | TVA 10% |
| SOFTS-GINGER-BEER-20CL | Softs | Ginger beer 20cl | Ginger beer 20cl | 5,00 | TVA 10% |
| SOFTS-RED-BULL-25CL | Softs | Red Bull 25cl | Red Bull 25cl | 5,00 | TVA 10% |
| SOFTS-SIROP-A-L-EAU | Softs | Sirop à l’eau | 水兑糖浆 | 1,30 | TVA 10% |
| SOFTS-DIABOLO | Softs | Diabolo | Diabolo 糖浆汽水 | 1,90 | TVA 10% |
| SOFTS-JUS-DE-FRUITS-25CL | Softs | Jus de fruits 25cl | 果汁 25cl | 3,50 | TVA 10% |
| STARTERS-FOIE-GRAS-DE-CANARD-MAISON-AU-TORCHON-ENV- | Nos entrees | Foie gras de canard maison au torchon env. 100g (Maison Samaran) | 自制冷制鸭肝约 100g（Maison Samaran） | 16,50 | TVA 10% |
| STARTERS-FOIE-FRAIS-POELE-SAUCE-AU-POIVRE-VERT-MAIS | Nos entrees | Foie frais poêlé, sauce au poivre vert (Maison Samaran) | 煎鲜鸭肝，青胡椒汁（Maison Samaran） | 16,50 | TVA 10% |
| STARTERS-ASSIETTE-GOURMANDE-GASCONNE | Nos entrees | Assiette Gourmande gasconne | 加斯科涅美食拼盘：鸭柳、鸭肝、鸭胸火腿、绿叶沙拉 | 16,50 | TVA 10% |
| STARTERS-ASSIETTE-DE-JAMBON | Nos entrees | Assiette de jambon | 火腿拼盘：24 个月熟成 Serrano 火腿、鸭胸火腿 | 11,50 | TVA 10% |
| STARTERS-RILLETTES-DE-CANARD-MAISON | Nos entrees | Rillettes de canard maison | 自制鸭肉酱 | 9,50 | TVA 10% |
| STARTERS-SALADE-DE-GESIERS | Nos entrees | Salade de gésiers | 鸭胗沙拉：油封鸭胗、绿叶沙拉 | 8,00 | TVA 10% |
| STARTERS-SALADE-GERSOISE | Nos entrees | Salade gersoise | Gersoise 沙拉：油封鸭胗、油封鸭、绿叶沙拉 | 9,50 | TVA 10% |
| STARTERS-UF-POCHE-POELEE-DE-CHAMPIGNONS-DE-PARIS-ET | Nos entrees | Œuf poché, poêlée de champignons de Paris et sauce foie gras ; lardons fumés, oignons frits crispy | 水波蛋，巴黎蘑菇炒菜与鸭肝汁；配烟熏培根、脆炸洋葱 | 9,30 | TVA 10% |
| STARTERS-SALADE-C-URS-DE-CANARD-EN-PERSILLADE | Nos entrees | Salade Cœurs de canard en persillade | 香蒜欧芹鸭心沙拉（8 个鸭心） | 12,50 | TVA 10% |


## Modeling And Split Row Review

| sku | category | fr | zh | price | TVA |
| --- | --- | --- | --- | --- | --- |
| DESSERTS-CAFE-GOURMAND | Desserts | Café gourmand | 美食咖啡 | 7,00 | TVA 10% |
| DESSERTS-THE-GOURMAND | Desserts | Thé gourmand | 美食茶 | 8,50 | TVA 10% |
| HOT-DRINKS-CAFE-ALLONGE | La cafetteria | Café allongé | 美式咖啡 | 1,80 | TVA 10% |
| SAUCES-FOIE-GRAS-DE-CANARD | Sauces maison | Foie gras de canard | 鸭肝汁 | 4,10 | TVA 10% |
| SAUCES-ECHALOTES | Sauces maison | Échalotes | 葱香汁 | 2,60 | TVA 10% |
| SAUCES-AIOLI | Sauces maison | Aïoli | 蒜味蛋黄酱 | 1,00 | TVA 10% |
| SAUCES-POIVRE-VERT | Sauces maison | Poivre vert | 青胡椒汁 | 3,10 | TVA 10% |
| SAUCES-MIEL-ET-THYM | Sauces maison | Miel et thym | 蜂蜜百里香汁 | 2,70 | TVA 10% |
| SAUCES-ROQUEFORT-AOP | Sauces maison | Roquefort AOP | AOP 罗克福奶酪汁 | 3,00 | TVA 10% |
| SAUCES-MARCHAND-DE-VIN | Sauces maison | Marchand de vin | 红酒商人汁 | 2,10 | TVA 20% |
| SAUCES-ECHALOTES-CONFITES | Sauces maison | Échalotes confites | 油封小葱汁 | 2,30 | TVA 10% |
| SIDES-GRATIN-DE-POMME-DE-TERRE-MAISON | Accompagnements | Gratin de pomme de terre maison | 自制土豆焗菜 | 4,50 | TVA 10% |
| SIDES-RATATOUILLE-MAISON | Accompagnements | Ratatouille maison | 自制普罗旺斯炖菜 | 4,50 | TVA 10% |
| SIDES-FRITES-MAISON | Accompagnements | Frites maison | 自制薯条 | 4,50 | TVA 10% |
| SIDES-GRATIN-DE-POMME-DE-TERRE-MAISON-2 | Accompagnements | Gratin de pomme de terre maison (Nos accompagnements maison) | 自制土豆焗菜 (自制配菜) | 4,50 | TVA 10% |
| SIDES-RATATOUILLE-MAISON-2 | Accompagnements | Ratatouille maison (Nos accompagnements maison) | 自制普罗旺斯炖菜 (自制配菜) | 4,50 | TVA 10% |
| SIDES-FRITES-MAISON-2 | Accompagnements | Frites maison (Nos accompagnements maison) | 自制薯条 (自制配菜) | 4,50 | TVA 10% |
| SOFTS-PERRIER-33CL | Softs | Perrier 33cl | Perrier 33cl | 3,00 | TVA 10% |
| SOFTS-GINGER-BEER-20CL | Softs | Ginger beer 20cl | Ginger beer 20cl | 5,00 | TVA 10% |
| SOFTS-RED-BULL-25CL | Softs | Red Bull 25cl | Red Bull 25cl | 5,00 | TVA 10% |


## TVA 20% Review

All TVA 20% rows are currently marked as alcohol. Confirm this before production.

| sku | category | fr | zh | price | TVA |
| --- | --- | --- | --- | --- | --- |
| DESSERTS-CROUSTADE-DES-MOUSQUETAIRES | Desserts | Croustade des mousquetaires | Croustade des mousquetaires：苹果与西梅酥、香草冰淇淋、阿马尼亚克小杯 | 7,00 | TVA 20% |
| DESSERTS-COUPE-GASCONNE | Desserts | Coupe gasconne | 加斯科涅冰杯：阿马尼亚克浸西梅 | 5,50 | TVA 20% |
| DIGESTIFS-ARMAGNAC-TARIQUET-VSOP-40-4CL | Digestifs | Armagnac Tariquet VSOP 40° 4cl | Armagnac Tariquet VSOP 40° 4cl | 5,00 | TVA 20% |
| DIGESTIFS-GET-27-17-9-6CL | Digestifs | Get 27 17,9° 6cl | Get 27 17,9° 6cl | 4,30 | TVA 20% |
| DIGESTIFS-GET-31-24-6CL | Digestifs | Get 31 24° 6cl | Get 31 24° 6cl | 4,50 | TVA 20% |
| DIGESTIFS-BAILEYS-17-6CL | Digestifs | Baileys 17° 6cl | Baileys 17° 6cl | 4,30 | TVA 20% |
| DIGESTIFS-MANZANA-18-6CL | Digestifs | Manzana 18° 6cl | Manzana 18° 6cl | 4,00 | TVA 20% |
| DIGESTIFS-DISARONNO-AMARETTO-28-6CL | Digestifs | Disaronno Amaretto 28° 6cl | Disaronno Amaretto 28° 6cl | 3,90 | TVA 20% |
| DIGESTIFS-COINTREAU-40-6CL | Digestifs | Cointreau 40° 6cl | Cointreau 40° 6cl | 5,30 | TVA 20% |
| DIGESTIFS-ST-FLORIAN-POIRE-WILLIAMS-40-5CL | Digestifs | St Florian Poire Williams 40° 5cl | St Florian Poire Williams 40° 5cl | 4,00 | TVA 20% |
| DIGESTIFS-ST-FLORIAN-PRUNE-40-5CL | Digestifs | St Florian Prune 40° 5cl | St Florian Prune 40° 5cl | 4,00 | TVA 20% |
| DIGESTIFS-LIMONCELLO-CELLINI-30-6CL | Digestifs | Limoncello Cellini 30° 6cl | Limoncello Cellini 30° 6cl | 4,90 | TVA 20% |
| DIGESTIFS-CALVADOS-40-6CL | Digestifs | Calvados 40° 6cl | Calvados 40° 6cl | 4,80 | TVA 20% |
| DIGESTIFS-JAMESON-40-6CL | Digestifs | Jameson 40° 6cl | Jameson 40° 6cl | 5,00 | TVA 20% |
| DIGESTIFS-JIM-BEAN-40-6CL | Digestifs | Jim Bean 40° 6cl | Jim Bean 40° 6cl | 5,00 | TVA 20% |
| DIGESTIFS-AKASHI-JAPONAIS-40-6CL | Digestifs | Akashi japonais 40° 6cl | Akashi japonais 40° 6cl | 5,00 | TVA 20% |
| DIGESTIFS-WOODFORD-43-2-6CL | Digestifs | Woodford 43,2° 6cl | Woodford 43,2° 6cl | 6,00 | TVA 20% |
| DIGESTIFS-DIPLOMATICO-RESERVA-40-4CL | Digestifs | Diplomatico Reserva 40° 4cl | Diplomatico Reserva 40° 4cl | 6,00 | TVA 20% |
| DIGESTIFS-HECHICERA-RESERVA-40-4CL | Digestifs | Hechicera Reserva 40° 4cl | Hechicera Reserva 40° 4cl | 6,00 | TVA 20% |
| IRISH-COFFEE-CAFE-GASCONNE | Irish coffee | Café Gasconne | Café Gasconne：阿马尼亚克、糖、浓缩咖啡、奶油 | 10,00 | TVA 20% |
| IRISH-COFFEE-IRISH | Irish coffee | Irish | Irish：威士忌、糖、浓缩咖啡、奶油 | 10,00 | TVA 20% |
| MAINS-CIVET-DE-CANARD-DU-CHEF-SAUCE-MARCHAND-DE- | Nos plats | Civet de canard du chef, sauce marchand de vin | 主厨红酒炖鸭，红酒商人汁 | 16,50 | TVA 20% |
| MENUS-MENU-AUCH | Menus | Menu Auch | Menu Auch | 29 | TVA 20% |
| SAUCES-MARCHAND-DE-VIN | Sauces maison | Marchand de vin | 红酒商人汁 | 2,10 | TVA 20% |
| WINES-BOTTLES-AOC-LA-CLAPE-LES-PINEDES-CHATEAU-MARMORIER | Vins en bouteille | AOC La Clape-les Pinèdes “Château Marmorières” 2023 | AOC La Clape-les Pinèdes “Château Marmorières” 2023 | 19,50 | TVA 20% |
| WINES-BOTTLES-IGP-HORGELUS-COTE-DE-GASCOGNE-CLASSIC-2023 | Vins en bouteille | IGP Horgelus-Côte de Gascogne classic 2023 (Vins rouges 75cl) | IGP Horgelus-Côte de Gascogne classic 2023 (红葡萄酒 75cl：地区酒) | 19,90 | TVA 20% |
| WINES-BOTTLES-AOP-PIC-SAINT-LOUP-LA-BASTIDE-PEYRA-2023 | Vins en bouteille | AOP Pic Saint Loup La Bastide Peyra 2023 | AOP Pic Saint Loup La Bastide Peyra 2023 | 29,80 | TVA 20% |
| WINES-BOTTLES-AOC-CAHORS-CHATEAU-PINERAIE-2021 | Vins en bouteille | AOC Cahors “Château Pineraie” 2021 | AOC Cahors “Château Pineraie” 2021 | 25,50 | TVA 20% |
| WINES-BOTTLES-AOP-MINERVOIS-HELEDUS-DOMAINE-PIERRE-FIL-2 | Vins en bouteille | AOP Minervois-Heledus-Domaine Pierre Fil 2022 | AOP Minervois-Heledus-Domaine Pierre Fil 2022 | 25,10 | TVA 20% |
| WINES-BOTTLES-AOP-VILLA-BYS-2020-DOMAINE-MONT-D-ORAAS-PY | Vins en bouteille | AOP Villa Bys 2020 Domaine Mont D’oraàs Pyrénées Atlantiques | AOP Villa Bys 2020 Domaine Mont D’oraàs Pyrénées Atlantiques | 48,90 | TVA 20% |
| WINES-BOTTLES-AOP-HOUNTAS-2020-DOMAINE-MONT-D-ORAAS-PYRE | Vins en bouteille | AOP Hountas 2020 Domaine Mont D’oraàs Pyrénées Atlantiques | AOP Hountas 2020 Domaine Mont D’oraàs Pyrénées Atlantiques | 33,90 | TVA 20% |
| WINES-BOTTLES-AOP-CAHORS-CHATEAU-DE-FLORE-2022 | Vins en bouteille | AOP Cahors-Château de Flore 2022 | AOP Cahors-Château de Flore 2022 | 24,60 | TVA 20% |
| WINES-BOTTLES-AOP-FRONTON-CHATEAU-PLAISANCE-BIO-2021 | Vins en bouteille | AOP Fronton-Château Plaisance Bio 2021 (Vins rouges 75cl) | AOP Fronton-Château Plaisance Bio 2021 (红葡萄酒 75cl：地区酒) | 24,30 | TVA 20% |
| WINES-BOTTLES-AOC-GAILLAC-DOMAINE-DE-LABARTHE-BIO-2020 | Vins en bouteille | AOC Gaillac-Domaine de Labarthe Bio 2020 | AOC Gaillac-Domaine de Labarthe Bio 2020 | 21,90 | TVA 20% |
| WINES-BOTTLES-AOC-L-AIME-CHAI-DOMAINE-MOUTHES-LE-BIHAN-B | Vins en bouteille | AOC L’aime Chai-Domaine Mouthes le Bihan Bio 2019 | AOC L’aime Chai-Domaine Mouthes le Bihan Bio 2019 | 21,10 | TVA 20% |
| WINES-BOTTLES-AOP-FITOU-LES-MILLE-ET-UNE-PARCELLES-2021 | Vins en bouteille | AOP Fitou les Mille et une Parcelles 2021 | AOP Fitou les Mille et une Parcelles 2021 | 19,90 | TVA 20% |
| WINES-BOTTLES-AOP-MADIRAN-MEINJARRE-DOMAINE-CHATEAU-D-AL | Vins en bouteille | AOP Madiran Meinjarre-Domaine Château d’Alain Baument 2020 | AOP Madiran Meinjarre-Domaine Château d’Alain Baument 2020 | 19,10 | TVA 20% |
| WINES-BOTTLES-AOC-CORBIERES-VIEILLES-VIGNES-CHATEAU-ETAN | Vins en bouteille | AOC Corbières Vieilles Vignes-Château Étang des Colombes 2022 | AOC Corbières Vieilles Vignes-Château Étang des Colombes 2022 | 19,20 | TVA 20% |
| WINES-BOTTLES-IGP-TARANI-MILLESIME-COMTE-TOLOSAN-2023 | Vins en bouteille | IGP Tarani Millésime comté Tolosan 2023 | IGP Tarani Millésime comté Tolosan 2023 | 17,90 | TVA 20% |
| WINES-BOTTLES-AOP-GRAVES-CHATEAU-RESPIDE-2022 | Vins en bouteille | AOP Graves-Château Respide 2022 | AOP Graves-Château Respide 2022 | 29,30 | TVA 20% |
| WINES-BOTTLES-AOP-PESSAC-LEOGNAN-LES-TERRASSES-DE-LAGARD | Vins en bouteille | AOP Pessac Léognan “Les Terrasses de Lagarde” 2018 | AOP Pessac Léognan “Les Terrasses de Lagarde” 2018 | 40,70 | TVA 20% |
| WINES-BOTTLES-AOP-HAUT-MEDOC-LA-CROIX-DE-DOMPIERRE-CHATE | Vins en bouteille | AOP Haut Médoc “La Croix de Dompierre” Château Dompierre 2019 | AOP Haut Médoc “La Croix de Dompierre” Château Dompierre 2019 | 45,10 | TVA 20% |
| WINES-BOTTLES-AOP-SAINT-JULIEN-SARGET-DE-GRUAUD-LAROSE-2 | Vins en bouteille | AOP Saint Julien “Sarget de Gruaud Larose” 2019 | AOP Saint Julien “Sarget de Gruaud Larose” 2019 | 80,30 | TVA 20% |
| WINES-BOTTLES-AOP-MARGAUX-AURORE-DE-DAUZAC-CHATEAU-DAUZA | Vins en bouteille | AOP Margaux Aurore de Dauzac “Château Dauzac” 2017 | AOP Margaux Aurore de Dauzac “Château Dauzac” 2017 | 65,70 | TVA 20% |
| WINES-BOTTLES-AOP-SAINT-JOSEPH-DOMAINE-COURBIS-2024 | Vins en bouteille | AOP Saint Joseph “Domaine Courbis” 2024 | AOP Saint Joseph “Domaine Courbis” 2024 | 36,90 | TVA 20% |
| WINES-BOTTLES-AOP-COTES-DU-RHONE-SAINT-ESPRIT-DELAS-FRER | Vins en bouteille | AOP Côtes du Rhône “Saint Esprit” Delas Frères 2022 | AOP Côtes du Rhône “Saint Esprit” Delas Frères 2022 | 20,30 | TVA 20% |
| WINES-BOTTLES-AOP-CROZES-HERMITAGES-DOMAINE-DES-GRANDS-C | Vins en bouteille | AOP Crozes Hermitages Domaine des Grands Chemins Delas Frères 2021 | AOP Crozes Hermitages Domaine des Grands Chemins Delas Frères 2021 | 40,10 | TVA 20% |
| WINES-BOTTLES-AOP-CHATEAUNEUF-DU-PAPE-DOMAINE-BEAURENARD | Vins en bouteille | AOP Châteauneuf-du-Pape Domaine Beaurenard 2021 | AOP Châteauneuf-du-Pape Domaine Beaurenard 2021 | 88,90 | TVA 20% |
| WINES-BOTTLES-AOP-BOURGUEIL-VIEILLES-VIGNES-2021 | Vins en bouteille | AOP Bourgueil Vieilles Vignes 2021 | AOP Bourgueil Vieilles Vignes 2021 | 29,90 | TVA 20% |
| WINES-BOTTLES-AOP-SAUMUR-DOMAINE-LAVIGNE-2023 | Vins en bouteille | AOP Saumur Domaine Lavigne 2023 | AOP Saumur Domaine Lavigne 2023 | 22,50 | TVA 20% |
| WINES-BOTTLES-AOP-MORGON-GRAND-CRAS-CHATEAU-DE-PIZAY-202 | Vins en bouteille | AOP Morgon “Grand Cras” Château de Pizay 2023 | AOP Morgon “Grand Cras” Château de Pizay 2023 | 35,60 | TVA 20% |
| WINES-BOTTLES-AOP-BROUILLY-CHATEAU-DE-SAINT-LAGER-2023 | Vins en bouteille | AOP Brouilly Château de Saint Lager 2023 | AOP Brouilly Château de Saint Lager 2023 | 29,50 | TVA 20% |
| WINES-BOTTLES-AOP-BOURGOGNE-DOMAINE-LES-VIGNES-DE-SAINT- | Vins en bouteille | AOP Bourgogne Domaine Les Vignes de Saint Germain 2023 | AOP Bourgogne Domaine Les Vignes de Saint Germain 2023 | 33,80 | TVA 20% |
| WINES-BOTTLES-AOP-GIVRY-LES-DRACY-DOMAINE-SARRAZIN-ET-FI | Vins en bouteille | AOP Givry “Les Dracy” Domaine Sarrazin et Fils 2023 | AOP Givry “Les Dracy” Domaine Sarrazin et Fils 2023 | 50,30 | TVA 20% |
| WINES-BOTTLES-AOP-POMMARD-DOMAINE-BERTHELEMOT-2022 | Vins en bouteille | AOP Pommard “Domaine Berthelemot” 2022 | AOP Pommard “Domaine Berthelemot” 2022 | 90,10 | TVA 20% |
| WINES-BOTTLES-AOC-LA-CLAPE-CHATEAU-MARMORIERES-2022 | Vins en bouteille | AOC La Clape Château Marmorières 2022 (Vins rouges 37,5cl) | AOC La Clape Château Marmorières 2022 (红葡萄酒 37,5cl) | 12,50 | TVA 20% |
| WINES-BOTTLES-AOP-FRONTON-CHATEAU-BELLEVUE-LA-FORET-2021 | Vins en bouteille | AOP Fronton Château Bellevue la Forêt 2021 | AOP Fronton Château Bellevue la Forêt 2021 | 12,50 | TVA 20% |
| WINES-BOTTLES-AOC-GAILLAC-DOMAINE-DE-LABARTHE-BIO-2020-2 | Vins en bouteille | AOC Gaillac Domaine de Labarthe Bio 2020 | AOC Gaillac Domaine de Labarthe Bio 2020 | 12,50 | TVA 20% |
| WINES-BOTTLES-LA-CLAPE-CHATEAU-MARMORIERES-2023 | Vins en bouteille | La Clape Château Marmorières 2023 | La Clape Château Marmorières 2023 | 12,50 | TVA 20% |
| WINES-BOTTLES-AOC-CAHORS-CHATEAU-PINERAIE-2021-2 | Vins en bouteille | AOC Cahors-Château Pineraie 2021 (Vins rouges 50cl) | AOC Cahors-Château Pineraie 2021 (红葡萄酒 50cl) | 17,80 | TVA 20% |
| WINES-BOTTLES-AOC-LA-CLAPE-CHATEAU-MARMORIERES-2023 | Vins en bouteille | AOC La Clape Château Marmorières 2023 (Vins rouges 50cl) | AOC La Clape Château Marmorières 2023 (红葡萄酒 50cl) | 15,60 | TVA 20% |
| WINES-BOTTLES-IGP-HORGELUS-COTE-DE-GASCOGNE-CLASSIC-2023-2 | Vins en bouteille | IGP Horgelus-Côte de Gascogne classic 2023 (Vins blancs secs 75cl) | IGP Horgelus-Côte de Gascogne classic 2023 (干白葡萄酒 75cl) | 21,20 | TVA 20% |
| WINES-BOTTLES-AOC-LA-CLAPE-CHATEAU-MARMORIERES-2023-2 | Vins en bouteille | AOC La Clape “Château Marmorières” 2023 | AOC La Clape “Château Marmorières” 2023 | 21,10 | TVA 20% |
| WINES-BOTTLES-AOC-GRAVES-CHATEAU-RESPIDE-2023 | Vins en bouteille | AOC Graves “Château Respide” 2023 | AOC Graves “Château Respide” 2023 | 29,30 | TVA 20% |
| WINES-BOTTLES-AOC-CHABLIS-DOMAINE-SERVIN-2023 | Vins en bouteille | AOC Chablis “Domaine Servin” 2023 | AOC Chablis “Domaine Servin” 2023 | 36,80 | TVA 20% |
| WINES-BOTTLES-AOC-SAINT-JOSEPH-DOMAINE-COURBIS-2023 | Vins en bouteille | AOC Saint Joseph “Domaine Courbis” 2023 | AOC Saint Joseph “Domaine Courbis” 2023 | 36,40 | TVA 20% |
| WINES-BOTTLES-AOC-SANCERRE-GRANDE-RESERVE-DOMAINE-BOURGE | Vins en bouteille | AOC Sancerre “Grande Réserve” Domaine Bourgeois 2023 Bio | AOC Sancerre “Grande Réserve” Domaine Bourgeois 2023 Bio | 39,90 | TVA 20% |
| WINES-BOTTLES-AOC-ANJOU-LA-CROISEE-DES-CHEMINS-DOMAINE-M | Vins en bouteille | AOC Anjou “La Croisée des chemins” Domaine Montgilet 2023 | AOC Anjou “La Croisée des chemins” Domaine Montgilet 2023 | 27,10 | TVA 20% |
| WINES-BOTTLES-IGP-HORGELUS-COTE-DE-GASCOGNE-CLASSIC-2023-3 | Vins en bouteille | IGP Horgelus-Côte de Gascogne classic 2023 (Vins moelleux 75cl) | IGP Horgelus-Côte de Gascogne classic 2023 (甜白葡萄酒 75cl) | 21,70 | TVA 20% |
| WINES-BOTTLES-AOC-LA-CLAPE-CHATEAU-MARMORIERES-2023-3 | Vins en bouteille | AOC La Clape Château Marmorières 2023 (Vins moelleux 75cl) | AOC La Clape Château Marmorières 2023 (甜白葡萄酒 75cl) | 21,70 | TVA 20% |
| WINES-BOTTLES-AOC-GAILLAC-DOMAINE-DE-LABARTHE-BIO-2023 | Vins en bouteille | AOC Gaillac Domaine de Labarthe Bio 2023 | AOC Gaillac Domaine de Labarthe Bio 2023 | 22,10 | TVA 20% |
| WINES-BOTTLES-IGP-HORGELUS-COTE-DE-GASCOGNE-CLASSIC-2024 | Vins en bouteille | IGP Horgelus-Côte de Gascogne classic 2024 (Vins rosés 75cl) | IGP Horgelus-Côte de Gascogne classic 2024 (桃红葡萄酒 75cl) | 21,10 | TVA 20% |
| WINES-BOTTLES-AOC-LA-CLAPE-CHATEAU-MARMORIERES-2023-4 | Vins en bouteille | AOC La Clape Château Marmorières 2023 (Vins rosés 75cl) | AOC La Clape Château Marmorières 2023 (桃红葡萄酒 75cl) | 21,10 | TVA 20% |
| WINES-BOTTLES-IGP-TARANI-MILLESIME-COMTE-TOLOSAN-2022 | Vins en bouteille | IGP Tarani Millésime comté Tolosan 2022 | IGP Tarani Millésime comté Tolosan 2022 | 17,20 | TVA 20% |
| WINES-BY-GLASS-IGP-HORGELUS-COTE-DE-GASCOGNE-CLASSIC-2023 | Vin au verre 16cl | IGP Horgelus-Côte de Gascogne classic 2023 | IGP Horgelus-Côte de Gascogne classic 2023 | 5,00 | TVA 20% |
| WINES-BY-GLASS-AOC-LA-CLAPE-CHATEAU-MARMORIERES-2022 | Vin au verre 16cl | AOC La Clape Château Marmorières 2022 | AOC La Clape Château Marmorières 2022 | 5,00 | TVA 20% |
| WINES-BY-GLASS-AOP-FRONTON-CHATEAU-PLAISANCE-BIO-2021 | Vin au verre 16cl | AOP Fronton-Château Plaisance Bio 2021 | AOP Fronton-Château Plaisance Bio 2021 | 5,50 | TVA 20% |
| WINES-BY-GLASS-AOC-CAHORS-CHATEAU-PINERAIE-2021 | Vin au verre 16cl | AOC Cahors-Château Pineraie 2021 | AOC Cahors-Château Pineraie 2021 | 5,50 | TVA 20% |
| WINES-BY-GLASS-AOP-PIC-SAINT-LOUP-HAUT-LIROU-2023 | Vin au verre 16cl | AOP Pic Saint Loup-Haut Lirou 2023 | AOP Pic Saint Loup-Haut Lirou 2023 | 6,50 | TVA 20% |
| WINES-BY-GLASS-IGP-HORGELUS-COTE-DE-GASCOGNE-CLASSIC-2023-2 | Vin au verre 16cl | IGP Horgelus-Côte de Gascogne classic 2023 (Verre de blanc sec) | IGP Horgelus-Côte de Gascogne classic 2023 (干白葡萄酒) | 5,00 | TVA 20% |
| WINES-BY-GLASS-AOC-LA-CLAPE-CHATEAU-MARMORIERES-2023 | Vin au verre 16cl | AOC La Clape Château Marmorières 2023 | AOC La Clape Château Marmorières 2023 | 5,00 | TVA 20% |
| WINES-BY-GLASS-IGP-HORGELUS-COTE-DE-GASCOGNE-CLASSIC-2023-3 | Vin au verre 16cl | IGP Horgelus-Côte de Gascogne classic 2023 (Verre de blanc moelleux) | IGP Horgelus-Côte de Gascogne classic 2023 (甜白葡萄酒) | 5,00 | TVA 20% |
| WINES-BY-GLASS-AOC-LA-CLAPE-CHATEAU-MARMORIERES-2023-2 | Vin au verre 16cl | AOC La Clape Château Marmorières 2023 (Verre de blanc moelleux) | AOC La Clape Château Marmorières 2023 (甜白葡萄酒) | 5,00 | TVA 20% |
| WINES-BY-GLASS-IGP-HORGELUS-COTE-DE-GASCOGNE-CLASSIC-2024 | Vin au verre 16cl | IGP Horgelus-Côte de Gascogne classic 2024 | IGP Horgelus-Côte de Gascogne classic 2024 | 5,00 | TVA 20% |
| WINES-BY-GLASS-AOC-LA-CLAPE-CHATEAU-MARMORIERES-2023-3 | Vin au verre 16cl | AOC La Clape Château Marmorières 2023 (Verre de rosé) | AOC La Clape Château Marmorières 2023 (桃红葡萄酒) | 5,00 | TVA 20% |


## Regenerate

```bash
pnpm run menu:review:au-gascon
```
