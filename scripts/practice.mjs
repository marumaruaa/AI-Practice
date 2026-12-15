import fs from 'node:fs'
import {execFileSync} from 'node:child_process'
const staged = process.argv.includes('--staged')
const git = (...args) => execFileSync('git', args, {encoding:'utf8',maxBuffer:64*1024*1024})
const read = path => (staged ? git('show', ':'+path) : fs.readFileSync(path,'utf8')).replace(/\r\n/g,'\n')
const files = git('ls-files','-z','--cached',...(staged?[]:['--others','--exclude-standard'])).split('\0').filter(p=>p&&(staged||fs.existsSync(p)))
const dirs = [...new Set(files.filter(p=>/^\d{4}-\d{2}-\d{2}\//.test(p)).map(p=>p.split('/').slice(0,2).join('/')))].sort().reverse()
const rows = dirs.map(dir=>{
  const [date,slug]=dir.split('/')
  if(!/^[a-z0-9_-]+$/i.test(slug)||new Date(date).toISOString().slice(0,10)!==date) throw Error('날짜 또는 폴더 이름 확인 '+dir)
  const doc=dir+'/README.md'
  if(!files.includes(doc)||!files.some(p=>p.startsWith(dir+'/')&&!/\.md$/i.test(p))) throw Error('소스와 README.md가 필요합니다 '+dir)
  const [heading,summary]=read(doc).trim().split(/\n+/)
  if(!heading.startsWith('# ')||!summary||summary.startsWith('#')) throw Error('제목과 요약을 확인하세요 '+doc)
  return {date,slug,title:heading.slice(2).replaceAll('|','&#124;'),summary,doc}
})
const body=['<!-- start -->','| 날짜 | 실습 |','| --- | --- |',...rows.map(r=>'| '+r.date+' | ['+r.title+']('+r.doc+') |'),'','## 학습 내용 정리','',...rows.map(r=>'- **'+r.title+'** — '+r.summary),'<!-- end -->'].join('\n')
const original=read('README.md')
const pattern=/<!-- start -->[\s\S]*?<!-- end -->/
if(!pattern.test(original)) throw Error('README 자동 생성 구역이 없습니다')
const updated=original.replace(pattern,()=>body)
if(staged){
  if(original!==updated) throw Error('node scripts/practice.mjs 실행 후 git add README.md 를 실행하세요.')
  const keys=/(?:sk-[a-zA-Z0-9_-]{20,}|gh[pousr]_[\w]{25,}|github_pat_\w{30,}|AKIA[A-Z0-9]{16}|AIza[\w-]{35}|-----BEGIN [A-Z ]*PRIVATE KEY-----|(?:api[_-]?key|access[_-]?token|password|client[_-]?secret)["']?\s*[:=]\s*["']?[\w./+-]{12,})/i
  for(const path of git('diff','--cached','--name-only','--diff-filter=ACMR','-z').split('\0').filter(Boolean)){
    if(keys.test(read(path))) throw Error('민감 정보 의심 파일을 확인하세요 '+path)
  }
}else fs.writeFileSync('README.md',updated)
console.log('실습 '+rows.length+'건 확인')
