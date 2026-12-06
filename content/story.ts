// Facts come from Chan's July 2026 résumé. Copy is plain first person: no slogans, no taglines.
export const story = {
  introduction: 'I study Computer Science at UCF and I’m an intern on the cybersecurity team at Siemens Energy, where I build AI tools and software for the team. This site has my work there and a couple of projects I built for a live event and a hackathon.',
  foundation: [
    // Chan's own words.
    'I got into CS in high school through competitive coding.',
    'Math has been the other big part. At Seminole State College I tutored algebra, trigonometry, statistics and calculus, and learned to explain the same idea in different ways for different students.',
    'I also reviewed math datasets used to train AI models at Highbrow Technology. Now I’m working on a B.S. in Computer Science at the University of Central Florida.',
  ],
  experience: [
    { date: 'JUN – SEP 2025', role: 'SWEP Intern', title: 'An AI tool for bid requirements', body: 'I built an internal tool that matches bid requirements to possible solutions, using RAG, embeddings, vector search and MongoDB. It cut the time spent on manual requirement-to-solution analysis by more than 80%.', tools: ['RAG', 'Embeddings', 'Vector search', 'MongoDB'] },
    { date: 'OCT 2025 – NOW', role: 'OES CYS Solution Intern', title: 'Tools for the cybersecurity team', body: 'I work on audit-report automation, an interactive demo of operational technology systems, and a threat-hunting platform where an analyst reviews what the AI flags. I work with cybersecurity specialists, software engineers and the sales team to turn their requirements into applications and documentation.', tools: ['Python / PyQt', 'Next.js / React', 'OT / ICS', 'Human-in-the-loop AI'] },
  ],
  projects: [
    {
      id: 'escape-room', index: '01', name: 'Escape Room Game', date: 'OCT 2025',
      title: 'A live escape room for many teams at once',
      summary: 'Teams scanned QR codes at checkpoints to unlock puzzles, and the organizers could watch every team’s progress live.',
      contribution: 'I built the QR checkpoints, the progress sync over WebSockets, the MongoDB storage and the organizer controls.',
      evidence: 'It handled about 4,600 requests during the six-hour event.',
      tools: ['Next.js', 'TypeScript', 'WebSocket', 'MongoDB'],
      source: { label: 'View repository', href: 'https://github.com/chanadinh/Escape-Room' },
      images: [{ src: '/images/projects/escape-room-event.png', width: 480, height: 640, alt: 'Escape Room event station with a Mission Success screen and three physical puzzle buttons.', caption: 'At the event' }],
    },
    {
      id: 'paemon', index: '02', name: 'Project Paemon', date: 'JAN – FEB 2025',
      title: 'A pixel-art companion made from a questionnaire',
      summary: 'You answer a few questions and get a pixel-art companion with its own character, abilities and AI-generated music.',
      contribution: 'I built it with a remote hackathon team. My part was connecting the front end to the back end: Next.js, Python, OpenAI, Stable Diffusion and the audio services.',
      evidence: 'It won Best Personal Project at the Nosu AI Hackathon.',
      tools: ['Next.js', 'Python', 'OpenAI', 'Stable Diffusion'],
      source: { label: 'Team submission', href: 'https://devpost.com/software/name-5ftgnj' },
      images: [
        { src: '/images/projects/paemon-companion.png', width: 979, height: 910, alt: 'Project Paemon screenshot showing the pixel-art companion Flutewisp, its stats, type, and moves.', caption: 'A generated companion' },
        { src: '/images/projects/paemon-questionnaire.png', width: 1918, height: 910, alt: 'Project Paemon questionnaire asking which special ability the player would choose, over a pixel-art forest.', caption: 'The questionnaire' },
      ],
    },
  ],
  toolkit: [
    {
      id: 'ai', name: 'AI & data', verb: 'RAG, search, data', title: 'AI and data',
      description: 'Models, retrieval and databases. Most of this I used to build the bid-requirements tool at Siemens Energy.',
      evidence: 'The bid tool at Siemens Energy used RAG, embeddings, vector search and MongoDB.',
      href: '#experience', linkLabel: 'See the internship',
      diagram: 'A retrieval workflow', diagramNote: 'Retrieved text goes into the prompt.', flow: ['Documents', 'Retrieval', 'Context', 'Answer'],
      groups: [
        { label: 'Models & methods', tools: ['RAG', 'LLMs', 'Embeddings', 'PyTorch'] },
        { label: 'Retrieval', tools: ['Vector search', 'OpenSearch', 'Azure AI Search'] },
        { label: 'Data stores', tools: ['MongoDB', 'MySQL'] },
      ],
    },
    {
      id: 'software', name: 'Software', verb: 'Front end, back end', title: 'Software',
      description: 'The languages, front-end frameworks and back-end services I build with.',
      evidence: 'For the escape room I built the progress sync over WebSockets, the MongoDB storage and the organizer controls.',
      href: '#escape-room', linkLabel: 'See the escape room',
      diagram: 'A real-time interaction', diagramNote: 'Every player sees the same state.', flow: ['Player action', 'Server', 'Shared state', 'Live update'],
      groups: [
        { label: 'Languages', tools: ['Python', 'Java', 'C/C++', 'TypeScript', 'SQL'] },
        { label: 'Interfaces', tools: ['React', 'Next.js', 'PyQt/PySide6'] },
        { label: 'Services', tools: ['Node.js', 'FastAPI', 'Flask'] },
      ],
    },
    {
      id: 'security', name: 'Cybersecurity', verb: 'Detection, hunting, OT', title: 'Cybersecurity',
      description: 'What I work with on the cybersecurity team at Siemens Energy.',
      evidence: 'With the cybersecurity team I work on audit-report automation, OT demos and a threat-hunting platform where an analyst reviews what the AI flags.',
      href: '#experience', linkLabel: 'See the internship',
      diagram: 'An analyst-led investigation', diagramNote: 'An analyst makes the final call.', flow: ['Telemetry', 'Detection', 'Analyst review', 'Decision'],
      groups: [
        { label: 'Detection language', tools: ['MITRE ATT&CK', 'Sigma'] },
        { label: 'Investigation', tools: ['Threat intelligence', 'Threat hunting'] },
        { label: 'Operational context', tools: ['OT/ICS security'] },
      ],
    },
    {
      id: 'delivery', name: 'Cloud & delivery', verb: 'Cloud, containers, Git', title: 'Cloud and delivery',
      description: 'Cloud platforms, containers, infrastructure and version control.',
      evidence: 'The code for this site is on GitHub.',
      href: 'https://github.com/chanadinh/next-portfolio', linkLabel: 'See this site’s code',
      diagram: 'From source to release', diagramNote: 'Code goes from Git to a release.', flow: ['Source', 'Package', 'Infrastructure', 'Release'],
      groups: [
        { label: 'Platforms', tools: ['AWS', 'Azure'] },
        { label: 'Packaging & infrastructure', tools: ['Docker', 'Kubernetes', 'Terraform'] },
        { label: 'Version control', tools: ['Git/GitHub'] },
      ],
    },
  ],
};
