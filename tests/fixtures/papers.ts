/** Trimmed from live arXiv and Daily Papers responses, with edge cases added. */
export const arxivFeed = `<?xml version='1.0' encoding='UTF-8'?>
<feed xmlns:arxiv="http://arxiv.org/schemas/atom" xmlns="http://www.w3.org/2005/Atom">
  <title>arXiv Query</title>
  <entry>
    <id>http://arxiv.org/abs/2612.37754v2</id>
    <title>Unified World Modeling
      &amp; Video</title>
    <updated>2026-12-23T18:59:59Z</updated>
    <link href="https://arxiv.org/abs/2612.37754v2" rel="alternate" type="text/html"/>
    <summary>  In an egocentric video,
      x &lt; y. </summary>
    <category term="cs.CV" scheme="http://arxiv.org/schemas/atom"/>
    <category term="cs.AI" scheme="http://arxiv.org/schemas/atom"/>
    <published>2026-12-22T18:59:59Z</published>
    <author><name>Kyungwon Cho</name></author>
    <author><name>Byungjun Kim</name></author>
  </entry>
  <entry>
    <id>http://arxiv.org/abs/2612.37755v1</id>
    <title>1984</title>
    <summary>Short.</summary>
    <category term="cs.CL" scheme="http://arxiv.org/schemas/atom"/>
    <published>2026-12-22T18:00:00Z</published>
    <author><name>Solo Author</name></author>
  </entry>
</feed>`;

export const dailyPaper = {
  paper: {
    id: "2612.37754",
    title: "Unified World Modeling & Video",
    summary: "In an egocentric video, x < y.",
    upvotes: 7,
    githubRepo: "https://github.com/xpchu/UniHDR",
    publishedAt: "2026-12-22T00:00:00.000Z",
    authors: [{ name: "Kyungwon Cho", hidden: false }, { name: "Removed Person", hidden: true }],
  },
  title: "Unified World Modeling & Video",
};
