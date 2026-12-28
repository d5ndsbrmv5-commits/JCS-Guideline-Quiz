window.JCS_CATALOG = {
  fields: [
    {id:'heart', name:'心不全・心筋疾患', icon:'heart'},
    {id:'coronary', name:'冠動脈疾患', icon:'artery'},
    {id:'rhythm', name:'不整脈', icon:'pulse'},
    {id:'valve', name:'弁膜疾患', icon:'valve'},
    {id:'pulmonary', name:'肺循環', icon:'lung'},
    {id:'vascular', name:'血管疾患', icon:'vessel'},
    {id:'congenital', name:'先天性心疾患', icon:'congenital'},
    {id:'prevention', name:'予防・管理', icon:'shield'},
    {id:'diagnosis', name:'診断・検査', icon:'scan'}
  ],
  guidelines: [
    {
      id:'hf2025', field:'heart', name:'心不全診療ガイドライン', year:'2025年改訂版',
      updated:'2025年12月19日更新', source:'https://www.j-circ.or.jp/cms/wp-content/uploads/2025/03/JCS2025_Kato.pdf',
      sourceName:'JCS/JHFS 2025 心不全診療ガイドライン',
      coverage:'推奨表の一部を収録（試行版）', bank:'questions/heart-failure.js', count:138
    }
  ]
};
