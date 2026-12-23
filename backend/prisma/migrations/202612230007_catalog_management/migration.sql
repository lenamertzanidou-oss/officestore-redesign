BEGIN;
CREATE TABLE "catalog_media" (
 "id" UUID PRIMARY KEY,
 "digest" CHAR(64) NOT NULL UNIQUE,
 "mime" TEXT NOT NULL CHECK ("mime" IN ('image/png','image/jpeg','image/webp')),
 "bytes" BYTEA NOT NULL CHECK (octet_length("bytes") BETWEEN 1 AND 5242880),
 "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE "inventory_movements" (
 "id" BIGSERIAL PRIMARY KEY,
 "productId" TEXT NOT NULL,
 "sku" TEXT NOT NULL,
 "name" TEXT NOT NULL,
 "reason" TEXT NOT NULL,
 "reference" TEXT,
 "actorId" TEXT,
 "onHandBefore" INTEGER NOT NULL,
 "onHandAfter" INTEGER NOT NULL,
 "reservedBefore" INTEGER NOT NULL,
 "reservedAfter" INTEGER NOT NULL,
 "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "inventory_movements_productId_createdAt_idx" ON "inventory_movements"("productId","createdAt");
-- Existing stock is the opening balance, not a fabricated historical movement.
INSERT INTO "inventory_movements" ("productId",sku,name,reason,"onHandBefore","onHandAfter","reservedBefore","reservedAfter")
SELECT i."productId",p.sku,p.name,'OPENING',0,i."onHand",0,i.reserved FROM "inventory" i JOIN "products" p ON p.id=i."productId";
CREATE FUNCTION record_inventory_movement() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE old_hand integer := 0; old_reserved integer := 0;
BEGIN
 IF TG_OP='UPDATE' THEN old_hand:=OLD."onHand"; old_reserved:=OLD.reserved; END IF;
 IF TG_OP='INSERT' OR old_hand<>NEW."onHand" OR old_reserved<>NEW.reserved THEN
  INSERT INTO "inventory_movements" ("productId",sku,name,reason,"reference","actorId","onHandBefore","onHandAfter","reservedBefore","reservedAfter")
  SELECT NEW."productId",sku,name,COALESCE(NULLIF(current_setting('officestore.stock_reason',true),''),'OTHER'),NULLIF(current_setting('officestore.stock_reference',true),''),NULLIF(current_setting('officestore.stock_actor',true),''),old_hand,NEW."onHand",old_reserved,NEW.reserved FROM "products" WHERE id=NEW."productId";
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER inventory_movement_trigger AFTER INSERT OR UPDATE ON "inventory" FOR EACH ROW EXECUTE FUNCTION record_inventory_movement();
COMMIT;
