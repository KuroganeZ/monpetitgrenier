-- Les souhaits (Game.wishlist) et la liste de cadeaux sont retirés :
-- jamais utilisés (0 jeu en souhait, lien cadeaux jamais créé).
DROP TABLE "GiftReservation";
ALTER TABLE "User" DROP COLUMN "giftListCode";
ALTER TABLE "Game" DROP COLUMN "wishlist";
ALTER TABLE "PersonalGameNote" DROP COLUMN "wishPriority";
DROP TYPE "WishPriority";
