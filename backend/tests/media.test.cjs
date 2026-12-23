const {test}=require('node:test');
const assert=require('node:assert/strict');
const sharp=require('sharp');
const {optimizeCatalogImage}=require('../dist/media.js');

test('JPG is decoded, auto-oriented, resized without crop, encoded as WebP and stripped of EXIF',async()=>{
  const input=await sharp({create:{width:1800,height:900,channels:3,background:'#2255bb'}}).jpeg({quality:95}).withMetadata({orientation:6}).toBuffer();
  const img=await optimizeCatalogImage(input);
  const meta=await sharp(img.bytes).metadata();
  assert.equal(img.mime,'image/webp');assert.equal(meta.format,'webp');
  assert.equal(meta.width,600);assert.equal(meta.height,1200);
  assert.equal(meta.exif,undefined);assert.equal(meta.icc,undefined);
  const pixel=await sharp(img.bytes).raw().toBuffer();
  assert.ok(Math.abs(pixel[0]-34)<8&&Math.abs(pixel[1]-85)<8&&Math.abs(pixel[2]-187)<8);
});
test('PNG alpha and small dimensions are preserved; WebP inputs are accepted',async()=>{
  const png=await sharp({create:{width:320,height:200,channels:4,background:{r:120,g:30,b:45,alpha:.5}}}).png().toBuffer();
  const img=await optimizeCatalogImage(png);
  const meta=await sharp(img.bytes).metadata();assert.equal(meta.format,'webp');
  assert.equal(meta.width,320);assert.equal(meta.height,200);assert.ok(meta.hasAlpha);
  const pixel=await sharp(img.bytes).raw().toBuffer();assert.ok(Math.abs(pixel[3]-128)<=1);
  const webp=await optimizeCatalogImage(img.bytes);assert.equal(webp.width,320);assert.equal(webp.height,200);
});
test('rejects nonimages, fake image signatures, truncated data, and oversized decoded pixels',async()=>{
  const jpeg=await sharp({create:{width:100,height:100,channels:3,background:'red'}}).jpeg().toBuffer();
  const truncated=Buffer.concat([jpeg.subarray(0,150),Buffer.from([255,217])]);
  const fake=Buffer.from([255,216,255,0,0,0,0,0,0,0,0,0,0,0,255,217]);
  const large=await sharp({create:{width:6000,height:6000,channels:3,background:'white'}}).jpeg().toBuffer();
  for(const invalid of [Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"></svg>'),fake,truncated,large,Buffer.alloc(5*1024*1024+1)]){
    await assert.rejects(optimizeCatalogImage(invalid),err=>err?.getResponse?.().code==='INVALID_IMAGE');
  }
});
