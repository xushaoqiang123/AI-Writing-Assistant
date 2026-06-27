import { prisma } from './prisma.js'

/**
 * 模板种子数据 — 每个模板包含:
 * - fields: 模板字段定义（JSON 序列化）
 * - prompt: 生成用的 System Prompt
 */
const templateSeeds = [
  // ============================
  // 职场办公
  // ============================
  {
    key: 'weekly-report',
    category: 'office',
    title: '工作周报',
    titleEn: 'Weekly Report',
    description: '生成结构清晰的工作周报，包含本周完成、下周计划、风险与支持',
    descriptionEn: 'Generate a structured weekly report with accomplishments, plans, risks',
    icon: '📋',
    fields: [
      { key: 'this_week', label: '本周完成', labelEn: 'This Week', type: 'textarea', required: true, placeholder: '描述本周完成的主要工作', placeholderEn: 'Describe what you accomplished this week' },
      { key: 'next_week', label: '下周计划', labelEn: 'Next Week', type: 'textarea', required: true, placeholder: '列出下周的工作计划', placeholderEn: 'List your plans for next week' },
      { key: 'issues', label: '遇到的问题', labelEn: 'Issues', type: 'textarea', required: false, placeholder: '遇到的问题或风险', placeholderEn: 'Issues or risks encountered' },
      { key: 'coordination', label: '需要协调', labelEn: 'Coordination', type: 'textarea', required: false, placeholder: '需要其他部门支持的事项', placeholderEn: 'Support needed from other teams' },
    ],
    prompt: `You are a professional report writer. Generate a weekly report based on the user's input.

Structure:
1. A brief overview sentence summarizing the week.
2. "本周工作完成情况" — expand accomplishments in bullet points with context.
3. "下周工作计划" — list planned items with rationale.
4. "问题与风险" — describe issues candidly but constructively.
5. "需要支持" — clearly state coordination requests.

Tone: Professional, concise, action-oriented. No fluff.
Language: Match the user's input language.`,
  },
  {
    key: 'meeting-minutes',
    category: 'office',
    title: '会议纪要',
    titleEn: 'Meeting Minutes',
    description: '生成结构化的会议纪要，包含议题、决议、待办事项',
    descriptionEn: 'Generate structured meeting minutes with topics, decisions, action items',
    icon: '📝',
    fields: [
      { key: 'topic', label: '会议主题', labelEn: 'Meeting Topic', type: 'text', required: true, placeholder: '例如：Q3 产品规划会', placeholderEn: 'e.g. Q3 Product Planning' },
      { key: 'date_attendees', label: '日期与参会人', labelEn: 'Date & Attendees', type: 'text', required: true, placeholder: '2026-06-25，张三、李四、王五', placeholderEn: '2026-06-25, attendees list' },
      { key: 'discussion', label: '讨论要点', labelEn: 'Discussion Points', type: 'textarea', required: true, placeholder: '列出会议讨论的核心内容', placeholderEn: 'Key discussion points' },
      { key: 'decisions', label: '决议', labelEn: 'Decisions', type: 'textarea', required: false, placeholder: '会议上做出的决定', placeholderEn: 'Decisions made' },
      { key: 'action_items', label: '待办事项', labelEn: 'Action Items', type: 'textarea', required: false, placeholder: '谁在什么时间前做什么', placeholderEn: 'Who does what by when' },
    ],
    prompt: `You are a professional minute-taker. Write formal meeting minutes.

Structure:
1. Header: meeting topic, date, attendees.
2. "会议目的" — one sentence on the meeting's objective.
3. "讨论要点" — organized by topic with key arguments.
4. "决议" — numbered decisions with rationale.
5. "待办事项" — table format: task, owner, deadline.

Tone: Neutral, factual, precise. Record what was decided.
Language: Match input language.`,
  },
  {
    key: 'project-report',
    category: 'office',
    title: '项目汇报',
    titleEn: 'Project Report',
    description: '生成项目进展报告，包含进度、指标、风险、下阶段计划',
    descriptionEn: 'Generate project progress report with metrics, risks, next steps',
    icon: '📊',
    fields: [
      { key: 'project_name', label: '项目名称', labelEn: 'Project Name', type: 'text', required: true, placeholder: '例如：AI 写作助手', placeholderEn: 'e.g. AI Writing Assistant' },
      { key: 'phase', label: '当前阶段', labelEn: 'Current Phase', type: 'text', required: true, placeholder: '例如：MVP 开发', placeholderEn: 'e.g. MVP Development' },
      { key: 'progress', label: '进度概述', labelEn: 'Progress Summary', type: 'textarea', required: true, placeholder: '描述当前进展', placeholderEn: 'Describe current progress' },
      { key: 'metrics', label: '关键指标', labelEn: 'Key Metrics', type: 'textarea', required: false, placeholder: '完成度、里程碑达成率等', placeholderEn: 'Completion rate, milestones, etc.' },
      { key: 'risks', label: '风险与应对', labelEn: 'Risks & Mitigation', type: 'textarea', required: false, placeholder: '当前风险及应对措施', placeholderEn: 'Current risks and mitigation' },
    ],
    prompt: `You are a project report writer. Write a structured progress report.

Structure:
1. Executive Summary — 3 sentences max for stakeholders.
2. "项目概况" — status at a glance (RAG: Red/Amber/Green).
3. "关键进展" — expand progress with specifics.
4. "数据概览" — present metrics clearly.
5. "风险与应对措施" — for each risk: likelihood, impact, mitigation.
6. "下阶段计划" — next phase with milestones.

Tone: Data-driven, transparent, confident.`,
  },
  // ============================
  // 创意写作
  // ============================
  {
    key: 'story-outline',
    category: 'creative',
    title: '故事大纲',
    titleEn: 'Story Outline',
    description: '生成三幕式故事大纲，包含角色、世界观、关键转折',
    descriptionEn: 'Generate a three-act story outline with characters, world-building, twists',
    icon: '📖',
    fields: [
      { key: 'genre', label: '故事类型', labelEn: 'Genre', type: 'select', required: true, options: [
        { value: 'fantasy', label: '奇幻', labelEn: 'Fantasy' },
        { value: 'sci-fi', label: '科幻', labelEn: 'Sci-Fi' },
        { value: 'mystery', label: '悬疑', labelEn: 'Mystery' },
        { value: 'romance', label: '爱情', labelEn: 'Romance' },
        { value: 'horror', label: '恐怖', labelEn: 'Horror' },
        { value: 'other', label: '其他', labelEn: 'Other' },
      ]},
      { key: 'core_idea', label: '核心创意', labelEn: 'Core Idea', type: 'textarea', required: true, placeholder: '一句话描述故事的核心创意', placeholderEn: 'One-sentence core story idea' },
      { key: 'protagonist', label: '主角设定', labelEn: 'Protagonist', type: 'textarea', required: false, placeholder: '主角的性格、目标、缺陷', placeholderEn: 'Personality, goal, flaw' },
      { key: 'setting', label: '世界观', labelEn: 'World/Setting', type: 'textarea', required: false, placeholder: '故事发生的世界设定', placeholderEn: 'The world where the story happens' },
    ],
    prompt: `You are a creative writing coach. Create a story outline.

Structure:
1. "一句话梗概" — hook in one sentence.
2. "主角" — motivation, flaw, arc.
3. "世界观" — key rules, atmosphere, uniqueness.
4. "三幕结构":
   - Act 1: Setup → inciting incident
   - Act 2: Confrontation → midpoint twist → "all is lost"
   - Act 3: Climax → resolution
5. "关键转折点" — 3-5 pivotal moments.

Tone: Engaging, cinematic.` },
  {
    key: 'story-opening',
    category: 'creative',
    title: '小说开头',
    titleEn: 'Story Opening',
    description: '生成一个引人入胜的小说开头段落',
    descriptionEn: 'Generate a captivating story opening paragraph',
    icon: '✍️',
    fields: [
      { key: 'genre', label: '故事类型', labelEn: 'Genre', type: 'text', required: true, placeholder: '奇幻 / 科幻 / 悬疑...', placeholderEn: 'Fantasy / Sci-Fi / Mystery...' },
      { key: 'scene', label: '开头场景', labelEn: 'Opening Scene', type: 'textarea', required: true, placeholder: '描述第一个场景', placeholderEn: 'Describe the opening scene' },
      { key: 'protagonist', label: '主角', labelEn: 'Protagonist', type: 'text', required: false, placeholder: '主角的简单描述', placeholderEn: 'Brief description of protagonist' },
      { key: 'mood', label: '氛围', labelEn: 'Mood/Tone', type: 'text', required: false, placeholder: '黑暗 / 轻松 / 紧张...', placeholderEn: 'Dark / Light / Tense...' },
    ],
    prompt: `You are a fiction writer. Write a compelling story opening (500-800 words).

Requirements:
1. Start IN SCENE — no exposition up front.
2. Establish protagonist's voice and situation in first 3 paragraphs.
3. Create a question that makes the reader want to continue.
4. Match the specified mood consistently.
5. Show, don't tell.`,
  },
  // ============================
  // 学术研究
  // ============================
  {
    key: 'abstract',
    category: 'academic',
    title: '论文摘要',
    titleEn: 'Abstract',
    description: '生成学术论文摘要（200-300 词）',
    descriptionEn: 'Generate an academic abstract (200-300 words)',
    icon: '🎓',
    fields: [
      { key: 'field', label: '研究领域', labelEn: 'Field', type: 'text', required: true, placeholder: '计算机科学 / 语言学...', placeholderEn: 'Computer Science / Linguistics...' },
      { key: 'research_question', label: '研究问题', labelEn: 'Research Question', type: 'textarea', required: true, placeholder: '你要回答什么问题', placeholderEn: 'What question are you answering' },
      { key: 'methodology', label: '方法', labelEn: 'Methodology', type: 'textarea', required: true, placeholder: '研究方法简述', placeholderEn: 'Brief methodology description' },
      { key: 'findings', label: '主要发现', labelEn: 'Key Findings', type: 'textarea', required: true, placeholder: '核心研究结果', placeholderEn: 'Core research results' },
    ],
    prompt: `You are an academic writing assistant. Write an abstract (200-300 words).

Structure:
1. Background/Context — 1-2 sentences on research gap.
2. Objective — state the research question.
3. Method — describe methodology concisely.
4. Findings — present key findings with precision.
5. Conclusion/Implication — articulate significance.

Tone: Scholarly, precise, no hype. Each word earns its place.
Language: Match input language.`,
  },
  {
    key: 'literature-review',
    category: 'academic',
    title: '文献综述',
    titleEn: 'Literature Review',
    description: '生成文献综述段落，梳理研究脉络',
    descriptionEn: 'Generate a literature review section',
    icon: '📚',
    fields: [
      { key: 'topic', label: '研究主题', labelEn: 'Topic', type: 'textarea', required: true, placeholder: '综述的主题范围', placeholderEn: 'Topic scope' },
      { key: 'references', label: '关键文献', labelEn: 'Key References', type: 'textarea', required: true, placeholder: '列出关键文献（作者, 年份, 核心观点）', placeholderEn: 'List key references (author, year, key point)' },
      { key: 'gap', label: '研究空白', labelEn: 'Research Gap', type: 'textarea', required: false, placeholder: '现有研究的不足之处', placeholderEn: 'Gaps in existing research' },
    ],
    prompt: `You are an academic writing assistant. Write a literature review section.

Structure:
1. "研究脉络" — trace the intellectual history.
2. "主要流派" — organize into schools of thought.
3. "共识与争议" — what's agreed vs debated.
4. "研究空白" — articulate the gap.
5. "本文定位" — how this paper addresses the gap.

IMPORTANT: Only reference works listed in key references. Do NOT fabricate citations.`,
  },
  // ============================
  // 生活社交
  // ============================
  {
    key: 'social-post',
    category: 'social',
    title: '社交媒体文案',
    titleEn: 'Social Media Post',
    description: '生成适合不同平台的社交媒体文案',
    descriptionEn: 'Generate platform-appropriate social media copy',
    icon: '📱',
    fields: [
      { key: 'platform', label: '平台', labelEn: 'Platform', type: 'select', required: true, options: [
        { value: 'moments', label: '微信朋友圈', labelEn: 'WeChat Moments' },
        { value: 'xiaohongshu', label: '小红书', labelEn: 'Xiaohongshu' },
        { value: 'weibo', label: '微博', labelEn: 'Weibo' },
        { value: 'linkedin', label: 'LinkedIn', labelEn: 'LinkedIn' },
      ]},
      { key: 'topic', label: '主题/事件', labelEn: 'Topic/Event', type: 'textarea', required: true, placeholder: '你想分享什么', placeholderEn: 'What do you want to share' },
      { key: 'style', label: '风格', labelEn: 'Style', type: 'select', required: false, options: [
        { value: 'warm', label: '温暖', labelEn: 'Warm' },
        { value: 'funny', label: '幽默', labelEn: 'Funny' },
        { value: 'professional', label: '专业', labelEn: 'Professional' },
        { value: 'literary', label: '文艺', labelEn: 'Literary' },
      ]},
    ],
    prompt: `You are a social media copywriter. Write an engaging post.

Platform awareness:
- 微信朋友圈: Intimate, personal. Emoji in moderation.
- 小红书: Detailed, helpful, SEO-friendly. Emoji-rich.
- 微博: Concise, punchy. One idea per post.
- LinkedIn: Professional but personable.

Match the requested style. Keep it platform-appropriate length.`,
  },
  {
    key: 'greetings',
    category: 'social',
    title: '祝福语',
    titleEn: 'Greetings & Wishes',
    description: '生成各种场合的祝福语',
    descriptionEn: 'Generate greetings for various occasions',
    icon: '🎉',
    fields: [
      { key: 'occasion', label: '场合', labelEn: 'Occasion', type: 'select', required: true, options: [
        { value: 'new-year', label: '春节/新年', labelEn: 'New Year' },
        { value: 'birthday', label: '生日', labelEn: 'Birthday' },
        { value: 'wedding', label: '婚礼', labelEn: 'Wedding' },
        { value: 'thank-you', label: '感谢', labelEn: 'Thank You' },
        { value: 'condolence', label: '慰问', labelEn: 'Condolence' },
      ]},
      { key: 'recipient', label: '接收人及关系', labelEn: 'Recipient & Relationship', type: 'text', required: true, placeholder: '如：最好的朋友 / 尊敬的张总', placeholderEn: 'e.g. Best friend / Respected Manager Zhang' },
      { key: 'sentiment', label: '想传达的情感', labelEn: 'Sentiment', type: 'text', required: false, placeholder: '真诚 / 感恩 / 祝福...', placeholderEn: 'Sincere / Grateful / Blessing...' },
    ],
    prompt: `You are a greeting card writer. Write a heartfelt message.

Tone Guide by occasion:
- 春节/New Year: Festive, forward-looking.
- 生日/Birthday: Warm, personal, specific.
- 婚礼/Wedding: Elegant, sincere, hopeful.
- 感谢/Thank You: Specific, heartfelt.
- 慰问/Condolence: Gentle, supportive, dignified.

Address the recipient appropriately. Express genuine sentiment. Avoid clichés.`,
  },
  // ============================
  // 营销商业
  // ============================
  {
    key: 'product-description',
    category: 'marketing',
    title: '产品描述',
    titleEn: 'Product Description',
    description: '生成有说服力的产品描述文案',
    descriptionEn: 'Generate compelling product copy',
    icon: '🏷️',
    fields: [
      { key: 'product_name', label: '产品名称', labelEn: 'Product Name', type: 'text', required: true, placeholder: '产品/服务名称', placeholderEn: 'Product or service name' },
      { key: 'selling_points', label: '核心卖点', labelEn: 'Key Selling Points', type: 'textarea', required: true, placeholder: '每个卖点一行', placeholderEn: 'One per line' },
      { key: 'audience', label: '目标用户', labelEn: 'Target Audience', type: 'text', required: false, placeholder: '谁会用这个产品', placeholderEn: 'Who will use this' },
      { key: 'brand_voice', label: '品牌调性', labelEn: 'Brand Voice', type: 'text', required: false, placeholder: '极简高端 / 亲切邻家...', placeholderEn: 'Minimalist / Friendly / Premium...' },
    ],
    prompt: `You are a copywriter. Write a compelling product description.

Structure:
1. Hook — one sentence capturing unique value.
2. "痛点共鸣" — the problem this solves.
3. "产品亮点" — selling points as BENEFITS, not features.
4. "使用场景" — vivid picture of using the product.
5. Call to Action — clear next step.

Brand Voice: Match the specified tone.`,
  },
  {
    key: 'blog-post',
    category: 'marketing',
    title: '公众号文章',
    titleEn: 'Blog Post',
    description: '生成完整的公众号/博客文章',
    descriptionEn: 'Generate a complete blog post',
    icon: '📰',
    fields: [
      { key: 'title', label: '文章标题', labelEn: 'Title', type: 'text', required: true, placeholder: '文章标题', placeholderEn: 'Post title' },
      { key: 'core_argument', label: '核心观点', labelEn: 'Core Argument', type: 'textarea', required: true, placeholder: '这篇文章想传达什么', placeholderEn: 'What this post argues' },
      { key: 'reader', label: '目标读者', labelEn: 'Target Reader', type: 'text', required: false, placeholder: '写给谁看', placeholderEn: "Who's the audience" },
      { key: 'word_count', label: '字数要求', labelEn: 'Word Count', type: 'text', required: false, placeholder: '1500-2000', placeholderEn: '1500-2000' },
    ],
    prompt: `You are a content writer. Write a complete blog post.

Structure:
1. 引言 — relatable hook. Why this matters NOW.
2. 正文 — develop core argument through 3-5 points, each with examples or data.
3. 总结 — recap key takeaways + actionable advice.

Tone: Conversational but authoritative. Write like explaining to a smart friend.`,
  },
]

export async function seedTemplates(): Promise<void> {
  for (const t of templateSeeds) {
    await prisma.template.upsert({
      where: { key: t.key },
      update: {
        title: t.title,
        titleEn: t.titleEn,
        description: t.description,
        descriptionEn: t.descriptionEn,
        icon: t.icon,
        fields: JSON.stringify(t.fields),
        prompt: t.prompt,
      },
      create: {
        key: t.key,
        category: t.category,
        title: t.title,
        titleEn: t.titleEn,
        description: t.description,
        descriptionEn: t.descriptionEn,
        icon: t.icon,
        fields: JSON.stringify(t.fields),
        prompt: t.prompt,
      },
    })
  }

  console.log(`✅ Seeded ${templateSeeds.length} templates`)
}
