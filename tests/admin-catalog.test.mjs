import {test} from 'node:test';
import assert from 'node:assert/strict';
import {translateAdmin} from '../src/utils/adminLanguage.js';
import {exportProductCsv,parseProductCsv,templateCsv} from '../src/utils/adminCsv.js';
test('Admin UI language switches independently of stored content',()=>{
  assert.equal(translateAdmin('en','Products'),'Products');
  assert.equal(translateAdmin('hy','Products'),'Ապրանքներ');
  assert.equal(translateAdmin('hy','Ապարան ջուր'),'Ապարան ջուր');
  assert.match(translateAdmin('hy','1 selling unit = 1 pack of {pack} items. Enter the price and inventory in whole packs.',{pack:12}),/12/);
});
test('Excel CSV round-trips Armenian text, formula prefixes, decimals and concurrency version',()=>{
  const p={sku:'TEST-001',slug:'test-product',name:'=Ապրանք, "անուն"',category:{slug:'water'},priceMinor:12550,oldPriceMinor:13000,inventory:{onHand:18},minQuantity:2,quantityStep:2,packSize:12,unitLabel:'բլոկ',description:'Առաջին տող\nԵրկրորդ տող',visualKey:'water',badge:'',isActive:true,isFeatured:false,images:[{url:'/api/v1/media/01234567-0123-0123-0123-012345678901',alt:'Նկար'}],specifications:['12 հատ'],updatedAt:'2026-12-23T00:00:00.000Z'};
  const csv=exportProductCsv([p]);assert.equal(csv[0],'\uFEFF');assert.ok(csv.includes("'=Ապրանք"));
  const [row]=parseProductCsv(csv);assert.equal(row.product.name,p.name);assert.equal(row.product.description,p.description);assert.equal(row.product.expectedUpdatedAt,p.updatedAt);assert.equal(row.product.expectedOnHand,18);assert.equal(row.product.priceMinor,12550);assert.deepEqual(row.product.images,p.images);
  assert.equal(parseProductCsv(templateCsv())[0].mode,'create');
  assert.throws(()=>parseProductCsv('sku,name\n1,test'));
  assert.throws(()=>parseProductCsv(csv.replace('v:2026','invalid:2026')));
});
