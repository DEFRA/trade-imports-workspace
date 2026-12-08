# Ruling, Sam, 8 December 2026: germinal products in the backend

Made after the backend design meeting on germinal products, with engineers and an architect.

1. The animals backend keeps one notifications collection. A category field tells live animals notifications from germinal products ones.
2. The frontend supplies the category. The backend does not work it out from the commodity code.
3. The outbox event for germinal products needs its own schema. It will not be the same as the live animals event: what the backend stores and what the event carries can differ. An architect is taking on that schema work, under its own ticket (EUDPA-882).
4. The germinal products theme now stops at the database: germinal notifications are stored, with the category. The backend forks the outbox: live animals notifications keep sending their events, and germinal products notifications send none until the separate ticket lands.
