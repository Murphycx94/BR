import fs from 'node:fs/promises'
import {Workbook,SpreadsheetFile} from '@oai/artifact-tool'
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
const w=Workbook.create(), loc=fileURLToPath(new URL('./',import.meta.url)),out=loc+'preview/'
await fs.mkdir(out,{recursive:true})
const names=['总览','试点清单','商品事实','小红书','快手','视频号','策略与脚本','制作派单','实验设计','发布数据','知识登记']
const tabs=names.map(n=>w.worksheets.add(n)), [home,t,f,x,k,v,d,p,e,r,b]=tabs
const pf=['小红书','快手','视频号'],ids=['YS01-X','YS01-K','YS01-V'],heads=['妙柔','洪江','洪江'], colors=['#974158','#985026','#256857']
const C=i=>String.fromCharCode(65+i), g=(s,a)=>s.getRange(a), set=(s,a,x)=>g(s,a).values=[[x]], ff=(s,a,x)=>g(s,a).formulas=[['='+x]], seq=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)), pad=i=>String(i+1).padStart(2,'0')
const navy='#223654',teal='#19685F',blue='#1E56A3', pale='#FFF6DD', font=(color,size=10,bold=false)=>({name:'Noto Sans CJK SC',size,color,bold})
const lists=(s,y,end,items)=>{for (const [a,values] of Object.entries(items))g(s,a+y+':'+a+end).dataValidation={rule:{type:'list',values}}}
function band(s,a,txt,fill,ink,h,sz=10){
let o=g(s,a);o.merge();o.values=[[txt]];o.format={fill,font:font(ink,sz,true),rowHeight:h,verticalAlignment:'center',wrapText:true,horizontalAlignment:'left'}}
const calc=(s,a)=>{let q=g(s,a);q.format.fill='#E1F1ED';q.format.font=font(teal,10,true)}
const base=(s,title,desc,width,hue,last)=>{
s.showGridLines=false;s.tabColor=hue;let z=C(width.length-1), ar=g(s,'A1:'+z+last)
ar.format={font:font(navy),verticalAlignment:'center',rowHeight:36,wrapText:true}
width.forEach((a,i)=>s.getCell(0,i).format.columnWidthPx=a)
g(s,'A1').format.rowHeight=6
let end=C(Math.min(width.length-1,width.findIndex((a,i)=>width.slice(0,i+1).reduce((a,b)=>a+b,0)>930)<0?width.length-1:width.findIndex((a,i)=>width.slice(0,i+1).reduce((a,b)=>a+b,0)>930)))
band(s,'A2:'+end+'2','  '+title,'#FFFFFF',hue,31,15)
band(s,'A3:'+end+'3','  '+desc,'#EDF1F6',navy,32)
}
const header=(s,idx,h,hue=navy)=>{let q=g(s,'A'+idx+':'+C(h.length-1)+idx);q.values=[h];q.format={fill:hue,font:font('#FFFFFF',10,true),rowHeight:29,wrapText:true,verticalAlignment:'center',horizontalAlignment:'center',borders:{insideVertical:{style:'thin',color:'#FFFFFF'}}}}
const ranges=[]
function grid(s,title,note,cols,widths,rows,locked,opts={},dates='',hue=navy,rh=43){
let head=cols.split('|'),z=C(head.length-1),last=rows.length+4
assert.equal(head.length,widths.length);base(s,title,note,widths,hue,last);header(s,4,head,hue)
let body=g(s,'A5:'+z+last);body.values=rows.map(a=>seq(head.length,i=>a[i]??null));body.format.font=font(blue);body.format.rowHeight=rh
for(let i=5;i<=last;i++){g(s,'A'+i+':'+z+i).format.fill=i%2?'#FFF9ED':'#FFF4DA';g(s,'A'+i+':'+C(locked-1)+i).format.fill=i%2?'#F1F5FA':'#E8EEF5'}
g(s,'A5:'+C(locked-1)+last).format.font=font(navy)
lists(s,5,last,opts)
for(const a of dates)g(s,a+'5:'+a+last).setNumberFormat('yyyy-mm-dd')
s.freezePanes.freezeRows(4);s.freezePanes.freezeColumns(2)
let tab=s.tables.add('A4:'+z+last,true,'Project'+tabs.indexOf(s));tab.style='TableStyleLight1';tab.showFilterButton=true
ranges.push([s.name,'A1:'+z+Math.min(7,last)])
}
const review=['待审','通过','退回'],lv=['L1','L2','L3','L4'],stat=['未开始','进行中','待审核','通过','退回','阻塞']
const job=[
['01','研究立项','品类PM','人群、场景、检索词、时间范围及同类对照标准；没有基线须标待定'],
['02','筛选样本','实习生','5 个独立作品有原件、采集时间、入选理由。记录同源组与流量性质'],
['03','逐篇拆解','品类PM','提交平台分析报告。每条定位页码或秒点，列同源差异、反例与未知'],
['04','需求判断','品类PM','交需求分析。脱敏原话与推测分开，写出顾虑、所需证据和反向线索'],
['05','策略与选题','品类PM','一份平台策略和三个选题，标样本及事实 ID。选一个方向并解释取舍'],
['06','脚本定稿','品类PM','三案均含标题、封面与脚本。主案 A/B 只改一处，剪辑确认可拍'],
['07','制作验收','剪辑','复用与补拍清单、授权、工时、两版成片。逐项比对，记录修改处'],
['08','测试预注册','品类PM','锁定流量、主指标、护栏、样本门槛、观察窗、判胜规则与批准预算'],
['09','发布回填','品类PM','先获发布许可。留存作品 ID、账号、发布时间、计划或场次与版本对应'],
['10','核数与复盘','品类PM','同窗分组对账，标干扰与经营贡献边界；给出保留、否定或待复测及依据'],
['11','知识归档','实习生','由 PM 提交结论，记录来源、日期、平台、等级、失效条件与下一轮任务']]
const rows=[
['YS01','G01','资料核对','品类PM','业务负责人','确认 SKU 及报告与试点关系。记录原件版本、授权、可用事实和禁用词','启动'],
['YS01','G02','产能与基线','往森','发起人','指定各 PM、剪辑、工时上限、基线来源；缺历史值标本轮建基线','启动'],
['YS01','G03','范围校准','往森','发起人','妙柔、洪江确认各自平台目标与样本范围，明确实际预算和发布审批人','G01、G02']]
ids.forEach((id,i)=>job.forEach(([no,title,who,ok],j)=>rows.push([id,id+'-'+no,title,who,[1,2,3,6,8].includes(j)?'品类PM':heads[i],ok,j?id+'-'+job[j-1][0]:'G03'])))
rows.push(['YS01','G04','项目验收','往森','发起人','检查三条证据链、五项效率指标、PM 独立完成情况，决定补测或推广','三平台 11'])
grid(t,'01   首期试点清单  /  羊毛蚕丝袜','先按任务 ID 筛选。PM 逐项确认，业务节点再由指定负责人复核。通过时填写成果、签名和日期。','任务 ID|节点 ID|工作项|执行角色|验收角色|交付物与通过条件|前置节点|状态|实际执行人|计划完成日|成果链接或编号|PM 确认人|验收签名|验收日期|实际人分钟|退回原因或阻塞项|签核记录',[101,129,130,103,116,354,125,108,125,141,211,132,130,136,130,222,145],rows.map(a=>[...a,'未开始']),7,{H:stat},'JN',navy,53)
for(let i=5;i<=41;i++)ff(t,'Q'+i,`IF(H${i}<>"通过",H${i},IF(OR(I${i}="",K${i}="",L${i}="",M${i}="",NOT(ISNUMBER(N${i}))),"缺签核资料","已签核"))`)
calc(t,'Q5:Q41');g(t,'Q5:Q41').conditionalFormats.add('containsText',{text:'缺',format:{fill:'#FBDACD',font:{color:'#8F3125'}}})
grid(f,'02   共享商品事实  /  一条表述一行','品名仅作项目标签。所有对外表述须能追溯到同款 SKU 及有效凭据。核准范围以 PM 记录为准。','事实 ID|类别|SKU 与款色|原始事实及单位|证据文件与页码|资料日期|允许使用的表述|限制与有效期|适用平台|审核|审核人|审核日期|证据等级',[115,140,161,223,237,130,235,220,136,102,115,131,132],seq(15,i=>['YS01-F'+pad(i),['商品名称','成分','功能','卖点','价格','检测依据','禁用表述'][i]]),1,{B:['商品名称','成分','功能','卖点','价格','检测依据','禁用表述','其他'],I:['三平台',...pf],J:review,M:lv},'FL',teal)
const qs=[
['图文','视频'],['短视频','直播切片'],['短视频','直播切片']]
const fields=[
'封面元素与标题承诺|搜索词与来源|首图至尾图或镜头顺序|种草理由与收藏动机假设|评论问题与商品路径|阅读、收藏、评论、分享|商品点击及成交口径',
'首 3 秒动作与原话摘要|人物身份与信任证据|口播停顿及镜头节奏|场景、展示动作与卖点|商品或进房衔接|3 秒留存及完播口径|商品点击、进房及成交',
'开场与叙事顺序|功能展示与可见边界|信任凭据及购买顾虑|短视频到直播承诺|场次、承接话术与商品|点击、进房与成交口径|自然、ADQ、微信豆或小店']
const note=['图文和视频都要覆盖。标题词与搜索后台词分列说明，收藏不能代替购买。','标出 0 至 3 秒动作，区分人物自述与可见证据，分别核查进房和商品承接。','短视频与直播场次须能对应。分开记录自然、ADQ、微信豆和小店的来源与口径。']
;[x,k,v].forEach((s,j)=>{
grid(s,'0'+(3+j)+'   '+pf[j]+'工作台  /  '+ids[j],note[j],
'样本 ID|任务 ID|形式|作品唯一编号|来源链接或原件|采集日期|入选依据及对照|观察窗及流量性质|同源组与版本差异|'+fields[j]+'|评论证据与页码或秒点|决策推断与反例|摘要及原创改编假设|数据凭据与缺失项|PM 初筛|初筛人|初筛日期|样本状态',
[158,108,119,175,212,132,228,212,210,...Array(7).fill(224),247,230,247,207,111,115,135,140],seq(5,i=>[ids[j]+'-S'+pad(i),ids[j]]),2,{C:qs[j],U:review},'FW',colors[j],65)
g(s,'D5:D9').setNumberFormat('@')
for(let i=5;i<=9;i++)ff(s,'X'+i,`IF(D${i}="","待收集",IF(COUNTIF($D$5:$D$9,D${i})>1,"作品重复",IF(OR(C${i}="",E${i}="",NOT(ISNUMBER(F${i})),G${i}="",H${i}=""),"待补来源",IF(AND(U${i}="通过",V${i}<>"",ISNUMBER(W${i})),"已初筛","待确认"))))`)
calc(s,'X5:X9')
})

const topics=ids.flatMap(id=>seq(3,i=>[id+'-D'+pad(i),id])),pair=ids.flatMap(id=>['A','B'].map(a=>[id+'-P'+a,id,id+'-T01',a]))
grid(d,'06   策略与脚本  /  每平台三个方向','每个方向都写脚本。每个平台选一个主案进入制作，另两案保留。长分镜可链接到带版本号的文档。','选题 ID|任务 ID|样本 ID 集合|事实 ID 集合|人群、场景与顾虑|平台策略与预期动作|选题与取舍|原创标题|封面构图及文案|逐页或逐秒脚本与口播|分镜文件及版本|方向|剪辑首审|方法 ID 与复用位置|PM 结论',[163,111,176,174,214,237,210,192,214,294,207,109,145,208,145],topics,2,{L:['主案','备选','淘汰'],M:['可直接执行','需修改','无法执行'],O:review},'',teal,70)
grid(p,'07   制作派单  /  每组共用一个母版','只改实验设计中的一个变量。剪辑核对素材授权、补拍清单和版本差异，未核准不得用于发布。','制作 ID|任务 ID|实验 ID|版本|选题 ID|脚本版本及差异|素材 ID 与授权凭据|可复用镜头及时间码|补拍动作与道具|剪辑顺序、字幕与交付规格|执行人|截止日|预计分钟|实际分钟|成片链接|授权确认|验收',[151,110,153,91,159,221,238,207,225,272,109,136,113,112,200,133,113],pair,4,{E:topics.map(a=>a[0]),P:['待核对','已授权','不可用'],Q:review},'L',teal,60)
grid(e,'08   实验设计  /  发布前登记并留存版本','预先写明一项主指标与停止规则。缺少可比分流时标记为观察性比较。计划变更另存版本，保留原件。','实验 ID|任务 ID|待验证假设|唯一变量|A 对照|B 变化|固定条件及分流方法|渠道及承接目标|主指标及方向|分子与分母定义|观察窗与归因窗|最低样本与停止规则|护栏与判定阈值|预算上限及批件|审批记录及版本|复盘结论与干扰项|经营影响与限制|下轮动作',[160,116,223,141,191,193,250,197,172,218,218,230,202,211,213,231,230,207],ids.map(id=>[id+'-T01',id]),2,{},'',teal,85)
grid(r,'09   发布数据  /  版本 × 来源 × 观察窗 × 指标','每行一个比率指标。未知留空，实测为零填 0。多指标不重复填消耗和成交额，保留后台原表。','制作 ID|任务 ID|实验 ID|版本|账号及作品 ID|发布时间|来源|计划或场次 ID|窗口与归因口径|指标名称|分子值|分母值|比率|消耗（元）|归因成交额（元）|导出凭据及行号|提取日期|异常与护栏|核数人',[159,109,151,84,192,170,145,176,202,166,105,103,112,134,166,225,124,199,104],seq(24,i=>pair[i%6]),4,{G:['自然','ADQ','微信豆','小店','其他付费','未知']},'Q',teal,48)
g(r,'E5:E28').setNumberFormat('@');g(r,'F5:F28').setNumberFormat('yyyy-mm-dd hh:mm');g(r,'H5:H28').setNumberFormat('@')
for(let i=5;i<=28;i++)ff(r,'M'+i,`IF(AND(ISNUMBER(K${i}),ISNUMBER(L${i}),L${i}>0,K${i}>=0),K${i}/L${i},"")`)
g(r,'M5:M28').setNumberFormat('0.00%');calc(r,'M5:M28');g(r,'N5:O28').setNumberFormat('#,##0.00')
grid(b,'10   知识登记  /  六库共用目录','商品事实原文仅在商品事实表维护。这里引用 ID。L1 单例观察，L2 多样本，L3 测试验证，L4 跨批次且跨场景复验。','条目 ID|任务 ID|库别|适用平台|来源 ID 或原件|来源日期|发现与证据|适用范围或授权期限|反例及失效条件|等级|实验证据 ID|验收状态|验收人|验收日期|后续复用任务 ID',[146,126,145,127,234,137,267,239,220,99,182,122,114,137,190],seq(24,i=>['YS01-Z'+pad(i)]),1,{B:['YS01',...ids],C:['商品事实','消费者洞察','爆款案例','内容方法','素材资产','测试实验'],D:['三平台',...pf],J:lv,L:review},'FN',teal)
base(home,'小野和子   /   AI 内容研发中枢     ·     羊毛蚕丝袜试点','项目 YS01     ｜     先在「试点清单」完成 G01 至 G03，再进入三个工作台。浅黄底为录入区，绿底为自动计算。',[140,121,126,136,127,136,135,148],navy,19)
header(home,5,['工作台','任务 ID','业务把关','执行 PM','计划样本','已初筛','已签核节点','节点总数'])
g(home,'A6:E8').values=pf.map((a,i)=>[a,ids[i],heads[i],null,5]);g(home,'A6:C8').format.fill='#EBF0F7';g(home,'D6:E8').format.fill=pale;g(home,'D6:E8').format.font=font(blue);calc(home,'F6:H8')
pf.forEach((a,j)=>{let i=j+6;ff(home,'F'+i,`COUNTIF('${a}'!$X$5:$X$9,"已初筛")`);ff(home,'G'+i,`COUNTIFS('试点清单'!$A$5:$A$41,B${i},'试点清单'!$Q$5:$Q$41,"已签核")`);ff(home,'H'+i,`COUNTIF('试点清单'!$A$5:$A$41,B${i})`);g(home,'A'+i).format.font=font(colors[j],11,true)})
g(home,'A9:D9').merge();set(home,'A9','  三平台合计   ·   不含 4 个项目级节点');for(let a of 'EFGH')ff(home,a+9,'SUM('+a+'6:'+a+'8)');g(home,'A9:H9').format.fill='#DBE4F1';g(home,'A9:H9').format.font=font(navy,11,true)
band(home,'A11:H11','  PM 首次操作     /     任务按 ID 关联，成片与原始数据沿用同一版本号',navy,'#FFFFFF',25)
;[['01   补资料','核对报告、SKU 与可用表述，指定各平台 PM。准备脱敏评论、可复用素材清单、账号基线和后台导出样表。'],['02   收样本','进入对应平台页。先填 C 至 H 列和 U 至 W 列。初筛只代表来源合格，逐条拆解后再交平台报告。'],['03   定方向','每平台 3 个方向进入「策略与脚本」。主案 A/B 关联同一选题，剪辑填「制作派单」并核对授权。'],['04   做测试','在「实验设计」锁定标准。发布后在「发布数据」按制作 ID 录入。未获授权不得发布或启动投放。'],['05   留证据','PM 在「试点清单」记录每步成果与签核。「知识登记」保留适用范围和反例。证据不足也要记录。'],['填写约定','原始文件另存，粘贴链接或路径。日期用年-月-日。编号列不改，排序须整表操作。签核统计不替代人工核验。'],['范围与来源','依据《小野和子｜AI内容研发中枢建设 Master Prompt V1.0》。每平台 5 个样本位，默认 1 组双版本，均待实录。']].forEach(([a,txt],j)=>{let i=12+j;set(home,'A'+i,'  '+a);g(home,'A'+i).format.fill='#DBE7F4';g(home,'A'+i).format.font=font(navy,10,true);band(home,'B'+i+':H'+i,'  '+txt,j%2?'#F2F6FA':'#F9FAFD',navy,32)})
for(let i of [4,10])g(home,'A'+i).format.rowHeight=10
// input tests in memory only
const read=(s,a)=>g(s,a).values[0][0]
set(r,'K5',0);set(r,'L5',10);set(r,'K6',3);set(r,'L6',0)
set(t,'H8','通过');g(x,'C5:H5').values=[['图文','Xtest','file',45000,'x','y']];g(x,'U5:W5').values=[['通过','test',45001]];w.recalculate()
console.log('checks',read(r,'M5'),read(r,'M6'),read(t,'Q8'),read(home,'F6'),read(home,'G6'))
assert.equal(read(r,'M5'),0);assert.ok(!read(r,'M6'));assert.equal(read(t,'Q8'),'缺签核资料');assert.equal(read(home,'F6'),1)
set(x,'D6','Xtest');g(t,'I8:N8').values=[['a',null,'k','l','m',45000]];w.recalculate();assert.equal(read(home,'F6'),0);assert.equal(read(home,'G6'),1)
for(let [s,a] of [[r,'K5:L6'],[t,'I8:N8'],[x,'C5:H5'],[x,'U5:W5'],[x,'D6']])g(s,a).clear({applyTo:'contents'})
set(t,'H8','未开始');w.recalculate()
console.log((await w.inspect({kind:'table',range:'总览!A5:H9',include:'values,formulas',tableMaxRows:5,tableMaxCols:8})).ndjson)
assert.deepEqual(g(home,'E9:H9').values[0],[15,0,0,33])
console.log((await w.inspect({kind:'match',searchTerm:'#REF!|#DIV/0!|#VALUE!|#NAME[?]|#N/A|#NUM!|#NULL!|#SPILL!|#CALC!',options:{useRegex:true,maxResults:10}})).ndjson)
const file=await SpreadsheetFile.exportXlsx(w);await file.save(out+'pilot.xlsx')
for(let [sheetName,range] of [['总览','A1:H18'],...ranges]){
let data=await w.render({sheetName,range,scale:sheetName=='总览'?1:.73,format:'png'});await fs.writeFile(loc+'check'+names.indexOf(sheetName)+'.png',new Uint8Array(await data.arrayBuffer()))}
