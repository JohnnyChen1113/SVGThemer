// lib/colorPresets.js
// Color palette presets from ggsci (R package for scientific journal palettes)
// Source: https://github.com/nanxstats/ggsci

export const PRESET_CATEGORIES = [
  {
    label: "Journals",
    palettes: [
      { label: "NPG (Nature)", colors: ["#E64B35","#4DBBD5","#00A087","#3C5488","#F39B7F","#8491B4","#91D1C2","#DC0000","#7E6148","#B09C85"] },
      { label: "AAAS (Science)", colors: ["#3B4992","#EE0000","#008B45","#631879","#008280","#BB0021","#5F559B","#A20056","#808180","#1B1919"] },
      { label: "NEJM", colors: ["#BC3C29","#0072B5","#E18727","#20854E","#7876B1","#6F99AD","#FFDC91","#EE4C97"] },
      { label: "Lancet", colors: ["#00468B","#ED0000","#42B540","#0099B4","#925E9F","#FDAF91","#AD002A","#ADB6B6","#1B1919"] },
      { label: "JAMA", colors: ["#374E55","#DF8F44","#00A1D5","#B24745","#79AF97","#6A6599","#80796B"] },
      { label: "BMJ", colors: ["#2A6EBB","#F0AB00","#C50084","#7D5CC6","#E37222","#69BE28","#00B2A9","#CD202C","#747678"] },
      { label: "JCO", colors: ["#0073C2","#EFC000","#868686","#CD534C","#7AA6DC","#003C67","#8F7700","#3B3B3B","#A73030","#4A6990"] },
      { label: "Frontiers", colors: ["#D51317","#F39200","#EFD500","#95C11F","#007B3D","#31B7BC","#0094CD","#164194","#6F286A","#706F6F"] },
    ],
  },
  {
    label: "D3 / Observable",
    palettes: [
      { label: "D3 Category10", colors: ["#1F77B4","#FF7F0E","#2CA02C","#D62728","#9467BD","#8C564B","#E377C2","#7F7F7F","#BCBD22","#17BECF"] },
      { label: "D3 Category20", colors: ["#1F77B4","#FF7F0E","#2CA02C","#D62728","#9467BD","#8C564B","#E377C2","#7F7F7F","#BCBD22","#17BECF","#AEC7E8","#FFBB78","#98DF8A","#FF9896","#C5B0D5","#C49C94","#F7B6D2","#C7C7C7","#DBDB8D","#9EDAE5"] },
      { label: "Observable", colors: ["#4269D0","#EFB118","#FF725C","#6CC5B0","#3CA951","#FF8AB7","#A463F2","#97BBF5","#9C6B4E","#9498A0"] },
      { label: "Primer", colors: ["#006EDB","#EB670F","#DF0C24","#179B9B","#30A147","#894CEB","#B88700","#CE2C85","#856D4C","#527A29"] },
      { label: "Atlassian", colors: ["#4688EC","#94C748","#C97CF4","#FCA700","#1558BC","#964AC0","#42B2D7","#E06C00"] },
    ],
  },
  {
    label: "Academic",
    palettes: [
      { label: "UChicago", colors: ["#800000","#767676","#FFA319","#8A9045","#155F83","#C16622","#8F3931","#58593F","#350E20"] },
      { label: "UChicago Light", colors: ["#800000","#D6D6CE","#FFB547","#ADB17D","#5B8FA8","#D49464","#B1746F","#8A8B79","#725663"] },
      { label: "LocusZoom", colors: ["#D43F3A","#EEA236","#5CB85C","#46B8DA","#357EBD","#9632B8","#B8B8B8"] },
      { label: "COSMIC Dark", colors: ["#171717","#7D0226","#300049","#165459","#3F2327","#0B1948","#E71012","#555555","#193006","#A8450C"] },
      { label: "COSMIC Light", colors: ["#2E2A2B","#CF4E9C","#8C57A2","#358DB9","#82581F","#2F509E","#E5614C","#97A1A7","#3DA873","#DC9445"] },
    ],
  },
  {
    label: "Fun",
    palettes: [
      { label: "Simpsons", colors: ["#FED439","#709AE1","#8A9197","#D2AF81","#FD7446","#D5E4A2","#197EC0","#F05C3B","#46732E","#71D0F5"] },
      { label: "Futurama", colors: ["#FF6F00","#C71000","#008EA0","#8A4198","#5A9599","#FF6348","#84D7E1","#FF95A8","#3D3B25","#ADE2D0"] },
      { label: "Rick & Morty", colors: ["#FAFD7C","#82491E","#24325F","#B7E4F9","#FB6467","#526E2D","#E762D7","#E89242","#FAE48B","#A6EEE6"] },
      { label: "Star Trek", colors: ["#CC0C00","#5C88DA","#84BD00","#FFCD00","#7C878E","#00B5E2","#00AF66"] },
      { label: "Tron Legacy", colors: ["#FF410D","#6EE2FF","#F7C530","#95CC5E","#D0DFE6","#F79D1E","#748AA6"] },
    ],
  },
  {
    label: "Flat UI",
    palettes: [
      { label: "Flat UI", colors: ["#c0392b","#d35400","#f39c12","#27ae60","#16a085","#2980b9","#8e44ad","#2c3e50","#7f8c8d","#bdc3c7"] },
      { label: "Flattastic", colors: ["#DA4453","#E95546","#F6BA59","#8BC163","#34BC9D","#3BB0D6","#4B8AD6","#977BD5","#D870A9","#AAB2BC"] },
      { label: "Aussie", colors: ["#F9CA24","#F0932B","#EB4D4B","#6AB04C","#C7ECEE","#22A6B3","#BE2EDD","#4834D4","#130F40","#535C68"] },
    ],
  },
  {
    label: "Classic",
    palettes: [
      { label: "Publication", colors: ["#2C7BB6","#D7191C","#1A9641","#FDAE61","#756BB1","#636363"] },
      { label: "Pastel", colors: ["#AEC6CF","#FFB347","#B5EAD7","#FF9AA2","#C7CEEA","#FFDAC1"] },
      { label: "Vivid", colors: ["#E63946","#F4A261","#2A9D8F","#264653","#E9C46A","#A8DADC"] },
      { label: "Grayscale", colors: ["#111111","#444444","#777777","#AAAAAA","#CCCCCC","#EEEEEE"] },
      { label: "Nature", colors: ["#386641","#6A994E","#A7C957","#F2E8CF","#BC4749","#BC6C25"] },
    ],
  },
];
