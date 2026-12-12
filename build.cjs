const fs=require('fs'),esbuild=require('esbuild')
const test=process.argv.includes('--test')
const read=p=>fs.readFileSync(p,'utf-8')
const bin=p=>fs.readFileSync(p).toString('base64')
const font=(file,family,weight,style='normal')=>'@font-face{font-family:'+family+';font-weight:'+weight+';font-style:'+style+';font-display:swap;src:url(data:font/woff2;base64,'+bin('node_modules/@fontsource/'+file+'/files/'+file+'-latin-'+weight+'-'+style+'.woff2')+') format("woff2")}'
let fonts=font('barlow-condensed','Condensed',900,'italic')+font('barlow','Barlow',600)+font('barlow','Barlow',700)+font('barlow','Barlow',800)
const css=read('ui.css').replace('/*FONTS*/',fonts)
const result=esbuild.buildSync({entryPoints:['src/main.js'],write:false,bundle:true,define:{__TEST__:String(test)},target:'es2020',legalComments:'none',minify:!test,loader:{'.jpg':'dataurl'}})
const js=result.outputFiles[0].text
const notice=['three/LICENSE','@fontsource/barlow/LICENSE','@fontsource/barlow-condensed/LICENSE'].map(path=>read('node_modules/'+path)).join('\n\n')
const host=process.env.VERCEL_PROJECT_PRODUCTION_URL
const card=host && /^[a-z0-9.-]+$/i.test(host)
  ? '<meta property="og:image" content="https://'+host+'/cover.jpg">\n<meta name="twitter:image" content="https://'+host+'/cover.jpg">'
  : ''
const html=read('template.html').replace('<!-- SOCIAL -->',card).replace('/*STYLE*/',()=>css).replace('/*GAME*/',()=>js.replace(/<\/script/gi,'<\\/script'))+'\n<!--\n'+notice.replace(/-->/g,'-- >')+'\n-->\n'
const path=test?'test.html':(process.argv[2]||'dist/index.html')
if(!test){
  fs.mkdirSync('dist',{recursive:true})
  fs.copyFileSync('docs/cover.jpg','dist/cover.jpg')
}
fs.writeFileSync(path,html)
console.log('Bundled',path,html.length)
