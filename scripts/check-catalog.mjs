// CI guard: server catalog ids/prices and client catalog ids must stay in sync.
import { CATALOG } from "../functions/src/catalog.js";
import { ITEMS } from "../web/src/catalog.js";
let bad = 0;
for (const id of Object.keys(CATALOG)) if (!ITEMS[id]) { console.error(`client missing ${id}`); bad++; }
for (const id of Object.keys(ITEMS)) if (!CATALOG[id]) { console.error(`server missing ${id}`); bad++; }
for (const [id, v] of Object.entries(CATALOG)) if (ITEMS[id] && ITEMS[id].price !== v.price) { console.error(`price mismatch ${id}: server ${v.price} vs client ${ITEMS[id].price}`); bad++; }
if (bad) process.exit(1);
console.log("catalog ok:", Object.keys(CATALOG).length, "items");
