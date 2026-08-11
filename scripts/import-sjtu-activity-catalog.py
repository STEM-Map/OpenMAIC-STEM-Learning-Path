"""Convert the supplied SJTU activity DOCX into the runtime resource catalog."""
import json, re, sys
from pathlib import Path
from docx import Document
from docx.oxml.ns import qn
from docx.text.paragraph import Paragraph

if len(sys.argv) != 2: raise SystemExit('Usage: import-sjtu-activity-catalog.py <source.docx>')
source = Path(sys.argv[1]); output = Path(__file__).parents[1] / 'data' / 'learning-path' / 'activity-catalog.json'
doc = Document(source); tables = {id(table._tbl): table for table in doc.tables}

def urls(cell):
    values=[]
    for link in cell._tc.xpath('.//w:hyperlink'):
        rid=link.get(qn('r:id'))
        if rid and rid in cell.part.rels: values.append(cell.part.rels[rid].target_ref)
    return list(dict.fromkeys(values))
def subject_list(value):
    groups=[('数学',['数学']),('量子|物理|天文',['物理与天文']),('化学|催化|电镜',['化学']),('机器人|振动|机械|无人机|航空航天',['工程']),('生命|基因|DNA|生物',['生命科学']),('农业|农庄|种子|食品',['农业科学']),('人工智能|AI|Python|数字人|网络空间安全|元宇宙|微纳',['人工智能与计算']),('环境|生态|低碳|能源',['环境与能源']),('景观|花展|园艺',['设计与自然教育'])]
    return [name for pattern,names in groups if re.search(pattern,value,re.I) for name in names] or ['综合科普']
def item_id(title,index):
    slug=re.sub(r'[^a-z0-9]+','-',title.lower()).strip('-')
    return f'{slug[:42] or "sjtu-activity"}-{index}'

records=[]; organizer=''; mode=''
for child in doc.element.body.iterchildren():
    if child.tag == qn('w:p'):
        value=Paragraph(child, doc._body).text.strip()
        if not value or value.startswith(('\u4e0a\u6d77\u4ea4\u901a\u5927\u5b66\u5b66\u9662\u6d3b\u52a8\u6c47\u603b','\u6309\u5b66\u9662','\u4f7f\u7528\u8bf4\u660e')): continue
        if value in {'\u7ebf\u4e0a\u6d3b\u52a8 / \u8d44\u6e90','\u7ebf\u4e0b\u6d3b\u52a8 / \u8d44\u6e90'}: mode='online' if value.startswith('\u7ebf\u4e0a') else 'offline'
        elif value != '\u539f\u6587\u672a\u6536\u5f55\u53ef\u786e\u8ba4\u6d3b\u52a8\u7684\u5355\u4f4d' and '\u539f\u6587\u672a\u6536\u5f55' not in value and '\u672a\u627e\u5230\u80fd\u76f4\u63a5\u8bc1\u660e' not in value: organizer=value
    elif child.tag == qn('w:tbl'):
        for row in tables[id(child)].rows[1:]:
            values=[cell.text.replace('\n',' / ').strip() for cell in row.cells]
            if len(values) < 5: continue
            title,schedule,location,description,note=values[:5]; links=[]
            for cell in row.cells: links.extend(urls(cell))
            source=' '.join(values)
            records.append({'id':item_id(title,len(records)+1),'title':title,'description':description,'subjects':subject_list(source),'tags':['sjtu',organizer,mode],'deliveryMode':mode or ('online' if '线上' in location else 'offline'),'organizer':organizer or '上海交通大学相关单位','schedule':schedule,'location':location,'sourceUrls':list(dict.fromkeys(links)),'availabilityStatus':'requires-confirmation' if re.search(r'待确认|历史活动记录|资料较早|不代表当前|未提供',source) else 'source-provided','sourceNote':note or '原文未提供额外备注。'})
output.parent.mkdir(parents=True,exist_ok=True); output.write_text(json.dumps(records,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
print(f'Wrote {len(records)} resources to {output}')
