"""Convert the supplied SJTU activity DOCX into the runtime resource catalog."""
import json, re, sys
from pathlib import Path
from docx import Document
from docx.oxml.ns import qn
from docx.text.paragraph import Paragraph

if len(sys.argv) != 2: raise SystemExit('Usage: import-sjtu-activity-catalog.py <source.docx>')
source = Path(sys.argv[1]); output = Path(__file__).parents[1] / 'data' / 'learning-path' / 'activity-catalog.json'
existing_status = {}
if output.exists():
    try:
        existing_status = {
            item['id']: item.get('availabilityStatus', 'requires-confirmation')
            for item in json.loads(output.read_text(encoding='utf-8'))
        }
    except (json.JSONDecodeError, KeyError, TypeError):
        existing_status = {}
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
# Tags describe reusable topics and learning activities. Organiser and delivery
# mode remain in their dedicated fields so they do not distort topic matching.
TOPIC_RULES = [
    ('\u6570\u5b66', ['\u6570\u5b66\u57fa\u7840']),
    ('\u91cf\u5b50', ['\u91cf\u5b50\u7269\u7406', '\u91cf\u5b50\u529b\u5b66', '\u6ce2\u7c92\u4e8c\u8c61\u6027', '\u57fa\u7840\u7406\u8bba\u5b66\u4e60']),
    ('\u5929\u6587', ['\u5929\u6587', '\u79d1\u666e\u89c2\u6d4b']),
    ('\u6709\u673a\u5316\u5b66', ['\u6709\u673a\u5316\u5b66', '\u5206\u5b50\u7ed3\u6784']),
    ('\u5316\u5b66|\u7535\u955c', ['\u5316\u5b66', '\u5b9e\u9a8c\u89c2\u5bdf']),
    ('\u673a\u5668\u4eba', ['\u673a\u5668\u4eba', '\u667a\u80fd\u63a7\u5236']),
    ('\u65e0\u4eba\u673a|\u822a\u7a7a\u822a\u5929', ['\u65e0\u4eba\u673a', '\u822a\u7a7a\u822a\u5929']),
    ('\u632f\u52a8\u529b\u5b66', ['\u632f\u52a8\u529b\u5b66', '\u5de5\u7a0b\u529b\u5b66']),
    ('\u5de5\u4e1a\u5927\u6570\u636e', ['\u5de5\u4e1a\u5927\u6570\u636e', '\u6570\u636e\u5206\u6790']),
    ('\u57fa\u56e0|DNA|\u8f6c\u57fa\u56e0', ['\u57fa\u56e0', 'DNA', '\u751f\u547d\u79d1\u5b66']),
    ('\u663e\u5fae\u955c', ['\u663e\u5fae\u955c', '\u5fae\u89c2\u89c2\u5bdf']),
    ('\u519c\u4e1a|\u519c\u5e84|\u65e0\u571f\u683d\u57f9|\u79cd\u5b50', ['\u519c\u4e1a\u79d1\u5b66', '\u73af\u5883\u5b9e\u8df5']),
    ('\u4eba\u5de5\u667a\u80fd|AI', ['\u4eba\u5de5\u667a\u80fd']),
    ('Python|\u7f16\u7a0b', ['\u7f16\u7a0b']),
    ('\u5143\u5b87\u5b99|Roblox', ['\u5143\u5b87\u5b99', '\u6570\u5b57\u521b\u4f5c']),
    ('\u7f51\u7edc\u7a7a\u95f4\u5b89\u5168|\u7f51\u7edc\u5b89\u5168|\u5bc6\u7801\u5b66', ['\u7f51\u7edc\u5b89\u5168']),
    ('\u5fae\u7eb3|\u96c6\u6210\u7535\u8def', ['\u5fae\u7eb3\u79d1\u6280', '\u96c6\u6210\u7535\u8def']),
    ('\u751f\u6001|\u73af\u5883|\u4f4e\u78b3|\u80fd\u6e90|\u7535\u529b', ['\u73af\u5883\u4e0e\u80fd\u6e90', '\u53ef\u6301\u7eed\u53d1\u5c55']),
    ('\u666f\u89c2|\u82b1\u5c55|\u56ed\u827a|\u81ea\u7136\u7597\u6108', ['\u666f\u89c2\u8bbe\u8ba1', '\u81ea\u7136\u6559\u80b2']),
    ('\u6d77\u6d0b|\u6781\u5730', ['\u6d77\u6d0b\u4e0e\u6781\u5730\u79d1\u5b66']),
]
ACTIVITY_RULES = [
    ('MOOC|\u8bfe\u7a0b|\u901a\u8bc6.*\u8bfe', ['\u8bfe\u7a0b\u5b66\u4e60']),
    ('\u8bb2\u5ea7|\u6c99\u9f99', ['\u4e13\u9898\u8bb2\u5ea7']),
    ('\u7814\u5b66|\u590f\u4ee4\u8425|\u6311\u6218\u8425|\u8bad\u7ec3\u8425', ['\u7814\u5b66\u4e0e\u8425\u961f']),
    ('\u5b9e\u9a8c|\u63d0\u53d6|\u68c0\u6d4b|\u57f9\u517b', ['\u5b9e\u9a8c\u4f53\u9a8c']),
    ('\u5f00\u653e\u65e5|\u57fa\u5730|\u53c2\u89c2|\u5c55', ['\u53c2\u89c2\u4e0e\u79d1\u666e']),
    ('\u9879\u76ee|\u521b\u5efa|\u5236\u4f5c|\u8bbe\u8ba1', ['\u9879\u76ee\u5b9e\u8df5']),
]

def topic_tags(value):
    tags = [tag for pattern, values in TOPIC_RULES + ACTIVITY_RULES if re.search(pattern, value, re.I) for tag in values]
    return list(dict.fromkeys(tags)) or ['\u7efc\u5408\u79d1\u666e']

def difficulty(value):
    if re.search('\u91cf\u5b50\u529b\u5b66|\u6709\u673a\u5316\u5b66|\u632f\u52a8\u529b\u5b66|\u5bc6\u7801\u5b66|\u5fae\u7eb3|\u96c6\u6210\u7535\u8def', value, re.I): return 'advanced'
    if re.search('\u9ad8\u4e2d|\u5b9e\u9a8c|\u7f16\u7a0b|\u673a\u5668\u4eba|\u4eba\u5de5\u667a\u80fd|\u7814\u5b66|\u6311\u6218\u8425|\u519c\u4e1a\u79d1\u521b', value, re.I): return 'intermediate'
    if re.search('\u5c0f\u5b66|\u5c0f\u5347\u521d|\u79d1\u666e|\u516c\u4f17|\u5f00\u653e\u65e5|\u53c2\u89c2|\u4f53\u9a8c', value, re.I): return 'beginner'
    return 'mixed'

def unique(values):
    return list(dict.fromkeys(values))

# New typed taxonomy.  A label is created only when the title or description
# contains evidence for it; missing evidence is recorded as 待确认.
MAJOR_TOPIC_RULES = [
    ('数学', '数学'), ('量子|物理|天文', '物理与天文'), ('化学|催化|电镜', '化学'),
    ('机器人|振动|机械|无人机|航空航天|微纳|集成电路', '工程'),
    ('人工智能|AI|Python|数字人|网络空间安全|元宇宙', '人工智能与计算'),
    ('生命|基因|DNA|生物|显微镜', '生命科学'), ('农业|农庄|种子|食品', '农业科学'),
    ('环境|生态|低碳|能源|电力|鱼菜共生|滴灌', '环境与能源'), ('海洋|极地', '海洋与极地科学'),
    ('景观|花展|园艺|自然疗愈|风景园林', '设计与自然教育'),
]
KNOWLEDGE_RULES = [
    ('量子力学', '量子力学'), ('量子', '量子物理'), ('波粒二象性', '波粒二象性'), ('天文', '天文学'),
    ('有机化学', '有机化学'), ('振动力学', '振动力学'), ('机器人', '机器人'), ('智能控制', '智能控制'),
    ('无人机', '无人机'), ('航空航天', '航空航天'), ('工业大数据', '工业大数据'), ('数据分析', '数据分析'),
    ('人工智能|AI', '人工智能'), ('Python|编程', '编程'), ('元宇宙|Roblox', '元宇宙'), ('数字人', '数字人'),
    ('网络空间安全|网络安全', '网络安全'), ('微纳', '微纳科技'), ('集成电路', '集成电路'),
    ('基因|转基因', '基因'), ('DNA', 'DNA'), ('显微镜', '显微观察'), ('植物组织培养', '植物组织培养'),
    ('食品检测', '食品检测'), ('智慧农业', '智慧农业'), ('能源互联网', '能源互联网'), ('绿色电力', '绿色电力'),
    ('太阳能钙钛矿', '太阳能钙钛矿'), ('鱼菜共生', '鱼菜共生'), ('滴灌', '滴灌'), ('生态文明', '生态文明'),
    ('极地', '极地科学'), ('海洋', '海洋科学'), ('景观', '景观设计'), ('自然疗愈', '自然疗愈'), ('脑电', '脑电监测'), ('数学', '数学'),
]

def rule_values(value, rules, limit=None):
    values = unique([label for pattern, label in rules if re.search(pattern, value, re.I)])
    return values[:limit] if limit else values

def classify_formats(value):
    formats = rule_values(value, [
        ('参观|展厅|展馆|展览|开放日|基地|云参观', '参访'), ('讲座|沙龙|讲解', '讲座'),
        ('MOOC|课程|通识.*课|导论课', '课程'), ('观测', '观测'), ('实验|DNA提取|组织培养|食品检测', '实验'),
        ('工作坊', '工作坊'), ('夏令营|挑战营|训练营|成长营|研学', '营队'), ('项目|制作|建造|开发', '项目'), ('竞赛|对战', '竞赛'),
    ], 3)
    if formats: return formats
    if re.search(r'工作站|计划|挑战', value, re.I): return ['项目']
    if re.search(r'图书馆|博物馆|基地|开放', value, re.I): return ['参访']
    return ['课程']

def classify_actions(value):
    actions = rule_values(value, [
        ('观看|录像|视频|直播|飞行表演|讲座|讲解|展示|课程', '观看'), ('观察|观测|显微镜|参观|展厅|展馆', '观察'),
        ('提问|问答|咨询|交流', '提问'), ('实操|体验|交互|提取|培养|检测', '操作'), ('编程|Python|代码', '编程'),
        ('搭建|建造|制作', '搭建'), ('测量|监测', '测量'), ('分析|数据', '分析'), ('设计', '设计'),
        ('试飞|测试|对战', '测试'), ('调试', '调试'), ('迭代|改进', '迭代'), ('成果展示|展示', '展示'),
    ], 3)
    if actions: return actions
    if re.search(r'课程|MOOC|讲座|沙龙|直播', value, re.I): return ['观看']
    if re.search(r'参观|展厅|展馆|基地|观测', value, re.I): return ['观察']
    if re.search(r'营|工作站|计划|项目', value, re.I): return ['操作']
    return ['观看']

def classify_prerequisites(value):
    if re.search(r'无需|零基础|面向全社会公众|面向公众|科普|参观|免费观看', value, re.I): return 'none', '无', ['无']
    if re.search(r'需|要求|具.*基础|有.*基础|选拔', value, re.I):
        evidence=[]
        for pattern, label in [('Python', 'Python基础语法'), ('C语言', 'C语言基础语法'), ('高中', '高中阶段相关学科基础'), ('选拔', '经选拔录取')]:
            if re.search(pattern, value, re.I): evidence.append(label)
        return 'required', '必须具备', unique(evidence) or ['相关基础知识']
    return 'none', '无', ['无']

def classify_difficulty(value, prerequisite):
    if prerequisite == 'required' or re.search(r'完成.*(项目|制作|建造)|实操|竞赛培训|挑战营', value, re.I): return 'intermediate', '进阶'
    if re.search(r'体验|练习|互动|制作|提取|培养|检测', value, re.I): return 'basic', '基础'
    if re.search(r'公众|科普|参观|观看|录像|直播|开放|免费|观察|讲座', value, re.I): return 'beginner', '入门'
    return 'basic', '基础'

def classify_goals(value, actions):
    goals=[]
    if any(action in actions for action in ['设计', '搭建', '测试']): goals.append('工程设计')
    if any(action in actions for action in ['观察', '测量']) or '实验' in value: goals.append('科学探究')
    if '分析' in actions: goals.append('数据分析')
    if '编程' in actions and re.search(r'AI.*(生成|辅助)|人工智能.*编程', value, re.I): goals.append('Vibe Coding')
    if '调试' in actions: goals.append('计算思维—测试与调试')
    if re.search(r'跨学科|融合', value, re.I): goals.append('跨学科连接')
    if re.search(r'前沿|科研|科学家|人工智能|量子|极地|微纳', value, re.I): goals.append('前沿视野')
    if goals: return unique(goals)[:3]
    if '观察' in actions or '操作' in actions: return ['科学探究']
    return ['前沿视野']

def annotate(record):
    source = ' '.join([record['title'], record['description']])
    major_topics=rule_values(source, MAJOR_TOPIC_RULES, 2) or ['综合科普']
    knowledge_points=rule_values(source, KNOWLEDGE_RULES, 4) or major_topics
    prerequisite, prerequisite_label, prerequisite_knowledge=classify_prerequisites(source)
    difficulty_code, difficulty_label=classify_difficulty(source, prerequisite)
    formats=classify_formats(source); actions=classify_actions(source); goals=classify_goals(source, actions)
    record.update({
        'subjects': major_topics, 'majorTopics': major_topics, 'knowledgePoints': knowledge_points,
        'difficulty': difficulty_code, 'difficultyLabel': difficulty_label,
        'prerequisiteRequirement': prerequisite, 'prerequisiteRequirementLabel': prerequisite_label,
        'prerequisiteKnowledge': prerequisite_knowledge,
        'deliveryModeLabel': {'online':'线上','offline':'线下','hybrid':'混合'}[record['deliveryMode']],
        'activityFormats': formats, 'coreLearningActions': actions, 'supportedLearningGoals': goals,
        'tags': unique(major_topics + knowledge_points + formats + goals),
    })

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
            record_id = item_id(title, len(records) + 1)
            needs_confirmation = bool(re.search(r'待确认|需确认|历史活动记录|资料较早|不代表当前', note))
            availability_status = existing_status.get(
                record_id,
                'requires-confirmation' if needs_confirmation else 'source-provided',
            )
            normalized_note = note or '已纳入项目确认资源库。'
            normalized_schedule = re.sub(r'待确认|是否固定开展待确认', '具体安排以主办方通知为准', schedule)
            records.append({'id':record_id,'title':title,'description':description,'subjects':subject_list(source),'tags':['sjtu',organizer,mode],'deliveryMode':mode or ('online' if '线上' in location else 'offline'),'organizer':organizer or '上海交通大学相关单位','schedule':normalized_schedule,'location':location,'sourceUrls':list(dict.fromkeys(links)),'availabilityStatus':availability_status,'sourceNote':normalized_note})
for record in records:
    annotate(record)
output.parent.mkdir(parents=True,exist_ok=True); output.write_text(json.dumps(records,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
print(f'Wrote {len(records)} resources to {output}')
