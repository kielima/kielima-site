/* Metanálise ao vivo — kielima.com/metanalise

   Mesmo contrato do resto do site: texto em COPY, uma chave por idioma,
   HTML só marca onde entra via data-i18n. O que não é texto — dados,
   gráficos — é montado aqui, e reconstruído a cada troca de idioma porque
   os rótulos dos gráficos (eixos, categorias, tooltip) não são nós
   data-i18n comuns.

   DATA é o extrato de dados_fck (revisao-sistematica-literatura) filtrado
   a pares comparáveis por m³ (exclui totais de estrutura inteira, que não
   têm a mesma unidade de análise, e linhas cuja unidade de CO₂ ainda não
   foi confirmada em kg/m³ — ver UNIT_STATS). Cada item é
   [fck_MPa, co2_kg_m3, cat, estrato, citacao_curta_ou_null, base] — o 5º campo
   (adicionado 2026-09-12, pedido da Kie) é uma citação curta tipo
   "Sobrenome et al., Ano" usada só como rótulo de UI no forest plot por
   estudo (clique numa família em "ci por família de material" para
   expandir); null quando dados_fck.autores está vazio. O 6º campo
   (2026-09-28, pedido da Kie) é a base do ligante do traço: 'P' (cimento
   Portland como ligante principal), 'N' (sem clínquer Portland: geopolímero,
   álcali-ativado, CSA, magnésio, gesso, madeira) ou 'M' (linha mista que junta
   os dois) -- alimenta o filtro "Só cimento Portland" (baseFilter). UNIT_STATS é a
   contagem de linhas de dados_fck por tipo de unidade de CO₂ relatada —
   nativo (publicada assim pelo artigo), derivado (convertida por nós) ou
   pendente (ainda na unidade original do estudo, por família: m², tonelada,
   kg, elemento inteiro, metro linear, índice já normalizado por MPa,
   outro). Gerado por script Python a partir do banco em 2026-09-12 — ver
   metanalise-export.py no repositório da RSL para reproduzir; ambos os
   arrays são recalculados a cada corrida do script, sem manutenção manual. */
(function () {
  'use strict';

  var CATS = ['geopolimero', 'uhpc', 'scm', 'reciclado', 'opc', 'ligantes', 'biobase', 'concreto_armado'];

  /* Subfamílias do cimento Portland (2026-10-11, F12, pedido da Kie): dentro da família
     «Cimento Portland (referência)» o forest mostra primeiro as subfamílias (tipo de cimento tal como o
     artigo o escreve) e só depois os estudos. d[8] = código da subfamília (só na família opc). Cada uma tem
     um botão (i) com a definição e a referência normativa; as que dizem «por confirmar» ainda não foram
     verificadas no texto da norma. Fonte dos códigos: lotes_cimento/subfamilia.py (repositório da RSL). */
  var SUBFAM = {"cp_i": {"pt": "CP I", "en": "CP I", "zh": "CP I", "pt_i": "Cimento Portland comum brasileiro. Clínquer + sulfatos de cálcio 95–100 %, adições 0–5 % (CP I-S: 90–94 % e 6–10 % de material carbonático). Fonte: ABNT NBR 16697:2018, Tabela 2 «Limites de composição do cimento Portland (porcentagem de massa)», secção 4.1, p. 5.", "en_i": "Brazilian ordinary Portland cement. Clinker + calcium sulfates 95–100 %, additions 0–5 % (CP I-S: 90–94 % and 6–10 % carbonate material). Source: ABNT NBR 16697:2018, Table 2 \"Composition limits of Portland cement (percentage by mass)\", section 4.1, p. 5."}, "cp_ii": {"pt": "CP II (E ou F, não separados)", "en": "CP II (E or F, not separated)", "zh": "CP II（E或F，未区分）", "pt_i": "Cimento Portland composto brasileiro, quando o artigo junta CP II-E e CP II-F sem os separar. Limites de cada um na ABNT NBR 16697:2018, Tabela 2 «Limites de composição do cimento Portland (porcentagem de massa)», secção 4.1, p. 5.", "en_i": "Brazilian composite Portland cement, when the article reports CP II-E and CP II-F together. Limits of each in ABNT NBR 16697:2018, Table 2 \"Composition limits of Portland cement (percentage by mass)\", section 4.1, p. 5."}, "cp_ii_e": {"pt": "CP II-E", "en": "CP II-E", "zh": "CP II-E", "pt_i": "Cimento Portland composto com escória granulada de alto-forno. Clínquer + sulfatos 51–94 %, escória 6–34 %, material carbonático 0–15 %. Fonte: ABNT NBR 16697:2018, Tabela 2 «Limites de composição do cimento Portland (porcentagem de massa)», secção 4.1, p. 5.", "en_i": "Composite Portland cement with granulated blast-furnace slag. Clinker + sulfates 51–94 %, slag 6–34 %, carbonate material 0–15 %. Source: ABNT NBR 16697:2018, Table 2 \"Composition limits of Portland cement (percentage by mass)\", section 4.1, p. 5."}, "cp_ii_f": {"pt": "CP II-F", "en": "CP II-F", "zh": "CP II-F", "pt_i": "Cimento Portland composto com material carbonático (fíler calcário). Clínquer + sulfatos 75–89 %, material carbonático 11–25 %. Fonte: ABNT NBR 16697:2018, Tabela 2 «Limites de composição do cimento Portland (porcentagem de massa)», secção 4.1, p. 5.", "en_i": "Composite Portland cement with carbonate material (limestone filler). Clinker + sulfates 75–89 %, carbonate material 11–25 %. Source: ABNT NBR 16697:2018, Table 2 \"Composition limits of Portland cement (percentage by mass)\", section 4.1, p. 5."}, "cp_ii_z": {"pt": "CP II-Z", "en": "CP II-Z", "zh": "CP II-Z", "pt_i": "Cimento Portland composto com material pozolânico. Clínquer + sulfatos 71–94 %, pozolana 6–14 %, material carbonático 0–15 %. Fonte: ABNT NBR 16697:2018, Tabela 2 «Limites de composição do cimento Portland (porcentagem de massa)», secção 4.1, p. 5.", "en_i": "Composite Portland cement with pozzolanic material. Clinker + sulfates 71–94 %, pozzolan 6–14 %, carbonate material 0–15 %. Source: ABNT NBR 16697:2018, Table 2 \"Composition limits of Portland cement (percentage by mass)\", section 4.1, p. 5."}, "cp_iii": {"pt": "CP III", "en": "CP III", "zh": "CP III", "pt_i": "Cimento Portland de alto-forno. Clínquer + sulfatos 25–65 %, escória granulada de alto-forno 35–75 %, material carbonático 0–10 %. Fonte: ABNT NBR 16697:2018, Tabela 2 «Limites de composição do cimento Portland (porcentagem de massa)», secção 4.1, p. 5.", "en_i": "Blast-furnace Portland cement. Clinker + sulfates 25–65 %, granulated blast-furnace slag 35–75 %, carbonate material 0–10 %. Source: ABNT NBR 16697:2018, Table 2 \"Composition limits of Portland cement (percentage by mass)\", section 4.1, p. 5."}, "cp_v_ari": {"pt": "CP V-ARI", "en": "CP V-ARI", "zh": "CP V-ARI", "pt_i": "Cimento Portland de alta resistência inicial: ≥ 14 MPa a 1 dia (ABNT NBR 16697:2018, Tabela 1, nota d, p. 4). Clínquer + sulfatos 90–100 %, material carbonático 0–10 %. Fonte da composição: ABNT NBR 16697:2018, Tabela 2 «Limites de composição do cimento Portland (porcentagem de massa)», secção 4.1, p. 5.", "en_i": "High early-strength Portland cement: ≥ 14 MPa at 1 day (ABNT NBR 16697:2018, Table 1, note d, p. 4). Clinker + sulfates 90–100 %, carbonate material 0–10 %. Composition source: ABNT NBR 16697:2018, Table 2 \"Composition limits of Portland cement (percentage by mass)\", section 4.1, p. 5."}, "cem_i": {"pt": "CEM I", "en": "CEM I", "zh": "CEM I", "pt_i": "Cimento Portland europeu, praticamente só clínquer (constituintes minoritários até 5 %). Norma: EN 197-1 (e versões nacionais BS, UNE, SIST, TS EN 197-1). Referência exacta (tabela e página) por confirmar: a norma só é vendida pelo organismo de normalização e não foi encontrada cópia gratuita legítima.", "en_i": "European Portland cement, practically clinker only (minor constituents up to 5 %). Standard: EN 197-1 (and national versions BS, UNE, SIST, TS EN 197-1). Exact reference (table and page) to be confirmed: the standard is only sold by the standards body and no legitimate free copy was found."}, "cem_ii_a": {"pt": "CEM II/A", "en": "CEM II/A", "zh": "CEM II/A", "pt_i": "Cimento Portland composto europeu com a menor faixa de adições (letra A; ex.: -L/-LL calcário, -M mistura, -S escória). Norma: EN 197-1. Referência exacta (tabela e página) por confirmar: a norma só é vendida pelo organismo de normalização e não foi encontrada cópia gratuita legítima.", "en_i": "European composite Portland cement with the lower additions range (letter A; e.g. -L/-LL limestone, -M mixed, -S slag). Standard: EN 197-1. Exact reference (table and page) to be confirmed: the standard is only sold by the standards body and no legitimate free copy was found."}, "cem_ii_b": {"pt": "CEM II/B", "en": "CEM II/B", "zh": "CEM II/B", "pt_i": "Cimento Portland composto europeu com a faixa de adições mais alta (letra B; ex.: B-V cinza volante, B-M mistura). Norma: EN 197-1. Referência exacta (tabela e página) por confirmar: a norma só é vendida pelo organismo de normalização e não foi encontrada cópia gratuita legítima.", "en_i": "European composite Portland cement with the higher additions range (letter B; e.g. B-V fly ash, B-M mixed). Standard: EN 197-1. Exact reference (table and page) to be confirmed: the standard is only sold by the standards body and no legitimate free copy was found."}, "cem_ii": {"pt": "CEM II (sem /A ou /B)", "en": "CEM II (no /A or /B)", "zh": "CEM II（未注明A/B）", "pt_i": "O artigo escreve «CEM II» sem dizer se é /A ou /B, por isso não se sabe a faixa de adições. Norma: EN 197-1. Referência exacta (tabela e página) por confirmar: a norma só é vendida pelo organismo de normalização e não foi encontrada cópia gratuita legítima.", "en_i": "The article writes \"CEM II\" without /A or /B, so the additions range is unknown. Standard: EN 197-1. Exact reference (table and page) to be confirmed: the standard is only sold by the standards body and no legitimate free copy was found."}, "cem_iii": {"pt": "CEM III", "en": "CEM III", "zh": "CEM III", "pt_i": "Cimento de alto-forno europeu (escória como constituinte principal; subtipos A, B, C). Norma: EN 197-1. Referência exacta (tabela e página) por confirmar: a norma só é vendida pelo organismo de normalização e não foi encontrada cópia gratuita legítima.", "en_i": "European blast-furnace cement (slag as main constituent; subtypes A, B, C). Standard: EN 197-1. Exact reference (table and page) to be confirmed: the standard is only sold by the standards body and no legitimate free copy was found."}, "cem_iv": {"pt": "CEM IV", "en": "CEM IV", "zh": "CEM IV", "pt_i": "Cimento pozolânico europeu. Norma: EN 197-1. Referência exacta (tabela e página) por confirmar: a norma só é vendida pelo organismo de normalização e não foi encontrada cópia gratuita legítima.", "en_i": "European pozzolanic cement. Standard: EN 197-1. Exact reference (table and page) to be confirmed: the standard is only sold by the standards body and no legitimate free copy was found."}, "cem_v": {"pt": "CEM V", "en": "CEM V", "zh": "CEM V", "pt_i": "Cimento composto europeu (escória + pozolana/cinza). Norma: EN 197-1. Referência exacta (tabela e página) por confirmar: a norma só é vendida pelo organismo de normalização e não foi encontrada cópia gratuita legítima.", "en_i": "European composite cement (slag + pozzolan/fly ash). Standard: EN 197-1. Exact reference (table and page) to be confirmed: the standard is only sold by the standards body and no legitimate free copy was found."}, "astm_type_i": {"pt": "ASTM Type I", "en": "ASTM Type I", "zh": "ASTM I型", "pt_i": "Cimento Portland de uso geral norte-americano (Type I: «para uso quando não se exigem as propriedades especiais dos outros tipos»). Norma verificada: ASTM C150-07 (cópia oficial incorporada por referência na regulamentação federal dos EUA, 30 CFR 250.901, publicada pela Public.Resource.Org). Tipos de cimento: secção 1.1, p. 1; tipos combinados (ex.: «Type I/II»): Nota 1, p. 1; ingredientes permitidos: secção 5.1, p. 2 — clínquer, sulfato de cálcio e até 5,0 % de calcário (5.1.3); requisitos de composição: Tabela 1, p. 2. As edições mais recentes (até C150/C150M-24) não foram verificadas.", "en_i": "North American general-use Portland cement (Type I: \"for use when the special properties specified for any other type are not required\"). Standard verified: ASTM C150-07 (official copy incorporated by reference in US federal regulations, 30 CFR 250.901, posted by Public.Resource.Org). Cement types: section 1.1, p. 1; combined types (e.g. \"Type I/II\"): Note 1, p. 1; permitted ingredients: section 5.1, p. 2 — clinker, calcium sulfate and up to 5.0 % limestone (5.1.3); composition requirements: Table 1, p. 2. Later editions (up to C150/C150M-24) were not verified."}, "astm_type_ii": {"pt": "ASTM Type II", "en": "ASTM Type II", "zh": "ASTM II型", "pt_i": "Cimento Portland de resistência moderada a sulfatos ou calor de hidratação moderado (Type II). Norma verificada: ASTM C150-07 (cópia oficial incorporada por referência na regulamentação federal dos EUA, 30 CFR 250.901, publicada pela Public.Resource.Org). Tipos de cimento: secção 1.1, p. 1; tipos combinados (ex.: «Type I/II»): Nota 1, p. 1; ingredientes permitidos: secção 5.1, p. 2 — clínquer, sulfato de cálcio e até 5,0 % de calcário (5.1.3); requisitos de composição: Tabela 1, p. 2. As edições mais recentes (até C150/C150M-24) não foram verificadas.", "en_i": "Portland cement with moderate sulfate resistance or moderate heat of hydration (Type II). Standard verified: ASTM C150-07 (official copy incorporated by reference in US federal regulations, 30 CFR 250.901, posted by Public.Resource.Org). Cement types: section 1.1, p. 1; combined types (e.g. \"Type I/II\"): Note 1, p. 1; permitted ingredients: section 5.1, p. 2 — clinker, calcium sulfate and up to 5.0 % limestone (5.1.3); composition requirements: Table 1, p. 2. Later editions (up to C150/C150M-24) were not verified."}, "astm_type_i_ii": {"pt": "ASTM Type I/II", "en": "ASTM Type I/II", "zh": "ASTM I/II型", "pt_i": "Cimento que cumpre ao mesmo tempo os Types I e II (designação combinada). Norma verificada: ASTM C150-07 (cópia oficial incorporada por referência na regulamentação federal dos EUA, 30 CFR 250.901, publicada pela Public.Resource.Org). Tipos de cimento: secção 1.1, p. 1; tipos combinados (ex.: «Type I/II»): Nota 1, p. 1; ingredientes permitidos: secção 5.1, p. 2 — clínquer, sulfato de cálcio e até 5,0 % de calcário (5.1.3); requisitos de composição: Tabela 1, p. 2. As edições mais recentes (até C150/C150M-24) não foram verificadas.", "en_i": "Cement meeting both Type I and Type II (combined designation). Standard verified: ASTM C150-07 (official copy incorporated by reference in US federal regulations, 30 CFR 250.901, posted by Public.Resource.Org). Cement types: section 1.1, p. 1; combined types (e.g. \"Type I/II\"): Note 1, p. 1; permitted ingredients: section 5.1, p. 2 — clinker, calcium sulfate and up to 5.0 % limestone (5.1.3); composition requirements: Table 1, p. 2. Later editions (up to C150/C150M-24) were not verified."}, "astm_type_ii_v": {"pt": "ASTM Type II/V", "en": "ASTM Type II/V", "zh": "ASTM II/V型", "pt_i": "Cimento que cumpre os Types II e V (designação combinada; o Type V é de alta resistência a sulfatos). Norma verificada: ASTM C150-07 (cópia oficial incorporada por referência na regulamentação federal dos EUA, 30 CFR 250.901, publicada pela Public.Resource.Org). Tipos de cimento: secção 1.1, p. 1; tipos combinados (ex.: «Type I/II»): Nota 1, p. 1; ingredientes permitidos: secção 5.1, p. 2 — clínquer, sulfato de cálcio e até 5,0 % de calcário (5.1.3); requisitos de composição: Tabela 1, p. 2. As edições mais recentes (até C150/C150M-24) não foram verificadas.", "en_i": "Cement meeting Types II and V (combined designation; Type V is high sulfate resistance). Standard verified: ASTM C150-07 (official copy incorporated by reference in US federal regulations, 30 CFR 250.901, posted by Public.Resource.Org). Cement types: section 1.1, p. 1; combined types (e.g. \"Type I/II\"): Note 1, p. 1; permitted ingredients: section 5.1, p. 2 — clinker, calcium sulfate and up to 5.0 % limestone (5.1.3); composition requirements: Table 1, p. 2. Later editions (up to C150/C150M-24) were not verified."}, "astm_c150": {"pt": "ASTM C150 (tipo não indicado)", "en": "ASTM C150 (type not given)", "zh": "ASTM C150（未注明型号）", "pt_i": "O artigo cita a ASTM C150 mas não diz o tipo (I a V). Norma verificada: ASTM C150-07 (cópia oficial incorporada por referência na regulamentação federal dos EUA, 30 CFR 250.901, publicada pela Public.Resource.Org). Tipos de cimento: secção 1.1, p. 1; tipos combinados (ex.: «Type I/II»): Nota 1, p. 1; ingredientes permitidos: secção 5.1, p. 2 — clínquer, sulfato de cálcio e até 5,0 % de calcário (5.1.3); requisitos de composição: Tabela 1, p. 2. As edições mais recentes (até C150/C150M-24) não foram verificadas.", "en_i": "The article cites ASTM C150 but not the type (I to V). Standard verified: ASTM C150-07 (official copy incorporated by reference in US federal regulations, 30 CFR 250.901, posted by Public.Resource.Org). Cement types: section 1.1, p. 1; combined types (e.g. \"Type I/II\"): Note 1, p. 1; permitted ingredients: section 5.1, p. 2 — clinker, calcium sulfate and up to 5.0 % limestone (5.1.3); composition requirements: Table 1, p. 2. Later editions (up to C150/C150M-24) were not verified."}, "astm_il": {"pt": "Type IL — PLC (ASTM C595)", "en": "Type IL — PLC (ASTM C595)", "zh": "IL型——石灰石硅酸盐水泥（ASTM C595）", "pt_i": "Cimento Portland de calcário (portland-limestone cement). Norma: ASTM C595. Referência exacta (tabela e página) por confirmar: a norma só é vendida pelo organismo de normalização e não foi encontrada cópia gratuita legítima.", "en_i": "Portland-limestone cement. Standard: ASTM C595. Exact reference (table and page) to be confirmed: the standard is only sold by the standards body and no legitimate free copy was found."}, "astm_c1157": {"pt": "ASTM C1157 (GU / HE / MH)", "en": "ASTM C1157 (GU / HE / MH)", "zh": "ASTM C1157（GU / HE / MH）", "pt_i": "Cimento hidráulico especificado por desempenho (GU uso geral, HE alta resistência inicial, MH calor moderado), sem limites de composição. Norma: ASTM C1157 (no Equador NTE INEN 2380, na Colômbia NTC 121). Referência exacta (tabela e página) por confirmar: a norma só é vendida pelo organismo de normalização e não foi encontrada cópia gratuita legítima.", "en_i": "Performance-specified hydraulic cement (GU general use, HE high early strength, MH moderate heat), with no composition limits. Standard: ASTM C1157 (Ecuador NTE INEN 2380, Colombia NTC 121). Exact reference (table and page) to be confirmed: the standard is only sold by the standards body and no legitimate free copy was found."}, "is_opc_grau": {"pt": "OPC 43/53 grade (Índia)", "en": "OPC 43/53 grade (India)", "zh": "OPC 43/53级（印度）", "pt_i": "Cimento Portland comum indiano classificado pela resistência mínima aos 28 dias. Normas verificadas (edições citadas pelos artigos; cópias oficiais publicadas pela Public.Resource.Org): IS 8112:2013 (grau 43) e IS 12269:2013 (grau 53). Fabrico: cláusula 4.1 e 4.1.1, p. 1 — além de gesso, só «melhoradores de desempenho» (cinza volante, escória, sílica ativa, calcário, cinza de casca de arroz, metacaulino) até 5 % cada e 5 % no total (Tabela 1, p. 1). Resistência à compressão aos 28 dias (672 ± 4 h): mínimo 43 MPa (IS 8112) e 53 MPa (IS 12269), Tabela 3, p. 3. Desde 2015 as duas foram integradas na IS 269:2015 (não verificada).", "en_i": "Indian ordinary Portland cement graded by minimum 28-day strength. Standards verified (editions cited by the articles; official copies posted by Public.Resource.Org): IS 8112:2013 (grade 43) and IS 12269:2013 (grade 53). Manufacture: clauses 4.1 and 4.1.1, p. 1 — besides gypsum, only \"performance improvers\" (fly ash, slag, silica fume, limestone, rice husk ash, metakaolin) up to 5 % each and 5 % in total (Table 1, p. 1). Compressive strength at 28 days (672 ± 4 h): minimum 43 MPa (IS 8112) and 53 MPa (IS 12269), Table 3, p. 3. Since 2015 both were merged into IS 269:2015 (not verified)."}, "gb_po": {"pt": "P·O / P·I (China)", "en": "P·O / P·I (China)", "zh": "P·O / P·I（中国）", "pt_i": "Cimentos Portland chineses. Norma verificada: GB 175-2023 (texto oficial no portal openstd.samr.gov.cn), secção 5.1, p. 2. Tabela 1: P·I = 100 % clínquer + gesso; P·II = 95–100 % clínquer + gesso e 0–5 % de escória ou de calcário. Tabela 2: P·O (cimento Portland comum) = 80–94 % clínquer + gesso, 6–20 % de materiais principais (escória, cinza volante ou pozolana) e 0–5 % de calcário como material de substituição. A edição anterior, GB 175-2007, foi retirada e não foi verificada.", "en_i": "Chinese Portland cements. Standard verified: GB 175-2023 (official text on openstd.samr.gov.cn), section 5.1, p. 2. Table 1: P·I = 100 % clinker + gypsum; P·II = 95–100 % clinker + gypsum and 0–5 % slag or limestone. Table 2: P·O (ordinary Portland cement) = 80–94 % clinker + gypsum, 6–20 % main constituents (slag, fly ash or pozzolan) and 0–5 % limestone as substitute. The previous edition, GB 175-2007, is withdrawn and was not verified."}, "as_gp": {"pt": "GP (Austrália)", "en": "GP (Australia)", "zh": "GP（澳大利亚）", "pt_i": "Cimento Portland de uso geral australiano (General Purpose), com pequena quantidade de adições minerais permitida. Norma: AS 3972 (AS/NZS 3972). Referência exacta (tabela e página) por confirmar: a norma só é vendida pelo organismo de normalização e não foi encontrada cópia gratuita legítima.", "en_i": "Australian General Purpose Portland cement, with a small amount of mineral additions allowed. Standard: AS 3972 (AS/NZS 3972). Exact reference (table and page) to be confirmed: the standard is only sold by the standards body and no legitimate free copy was found."}, "nc_cuba": {"pt": "P-35 / PP-25 (Cuba)", "en": "P-35 / PP-25 (Cuba)", "zh": "P-35 / PP-25（古巴）", "pt_i": "Cimentos cubanos: P-35 Portland (NC 95:2011) e PP-25 Portland pozolânico (NC 96:2011). Referência exacta (tabela e página) por confirmar: as cópias existem em servidores cubanos, mas não foi possível aceder-lhes para verificação.", "en_i": "Cuban cements: P-35 Portland (NC 95:2011) and PP-25 pozzolanic Portland (NC 96:2011). Exact reference (table and page) to be confirmed: copies exist on Cuban servers but could not be reached for verification."}, "branco": {"pt": "Cimento branco", "en": "White cement", "zh": "白水泥", "pt_i": "Cimento Portland branco, de clínquer com baixo teor de óxidos corantes. O artigo usa o factor de uma EPD comercial e não cita norma. No Brasil: CPB, ABNT NBR 16697:2018, Tabela 2 (p. 5).", "en_i": "White Portland cement, from clinker low in colouring oxides. The article uses the factor of a commercial EPD and cites no standard. In Brazil: CPB, ABNT NBR 16697:2018, Table 2 (p. 5)."}, "portland_sem_tipo": {"pt": "Portland / OPC sem tipo declarado", "en": "Portland / OPC, type not stated", "zh": "硅酸盐水泥/OPC（未注明型号）", "pt_i": "O artigo diz que usa cimento Portland («OPC», «Portland cement», às vezes com a classe de resistência), mas não diz o tipo nem cita a norma. Não é possível atribuí-lo a uma das subfamílias acima.", "en_i": "The article says it uses Portland cement (\"OPC\", \"Portland cement\", sometimes with the strength class) but gives neither the type nor the standard. It cannot be assigned to any subfamily above."}, "nao_declarado": {"pt": "Cimento não declarado", "en": "Cement not stated", "zh": "未注明水泥", "pt_i": "O artigo não diz que cimento o betão leva: o CO₂ vem de um factor genérico de base de dados (Ecoinvent, ICE, EPD média, etc.) para o betão de uma dada classe.", "en_i": "The article does not say which cement the concrete contains: the CO₂ comes from a generic database factor (Ecoinvent, ICE, average EPD, etc.) for concrete of a given class."}};
  var CATCODE = { g: 'geopolimero', u: 'uhpc', s: 'scm', r: 'reciclado', o: 'opc', l: 'ligantes', b: 'biobase', c: 'concreto_armado' };
  var TIERCODE = { p: 'principal', s: 'sensibilidade' };

  var DATA = [[47.4,343.2,"o","p","Assunção, 2020","P",null,0,"nao_declarado",50.0,"d"],[26.91,379.4,"r","p","Chippagiri et al., 2023","P",null,0,null,50.0,"n"],[65.1,316.0,"s","p","De Schepper et al., 2014","P",250.6,0,null,100.0,"d"],[84.2,212.0,"s","p","De Schepper et al., 2014","P",146.2,0,null,100.0,"d"],[57.8,306.0,"o","p","De Schepper et al., 2014","P",339.3,0,"cem_i",100.0,"d"],[69.3,322.0,"o","p","De Schepper et al., 2014","P",358.3,0,"cem_i",100.0,"d"],[132.5,560.0,"u","p","Wagner et al., 2023","P",null,0,null,50.0,"n"],[40.0,271.9,"o","p","Borges et al., 2014","P",null,0,"cp_ii_e",50.0,"p"],[40.0,75.1,"g","p","Borges et al., 2014","N",null,0,null,50.0,"p"],[32.0,463.0,"r","p","Mello, 2018","P",null,0,null,50.0,"c"],[25.0,286.37,"o","s","Figueiredo, 2017","P",null,0,"cp_ii_z",50.0,"n"],[25.0,214.9,"o","p","Rezende, 2019","P",null,0,"nao_declarado",50.0,"d"],[35.0,352.29,"o","s","Medeiros, 2012","P",null,0,"nao_declarado",50.0,"n"],[20.0,256.88,"o","s","Medeiros, 2012","P",null,0,"nao_declarado",50.0,"n"],[25.0,501.56,"c","p","Medeiros, 2016","P",null,0,null,50.0,"d"],[25.0,224.6,"o","p","Bento, 2016","P",null,1,"cp_iii",50.0,"d"],[40.0,661.0,"c","p","Bento, 2016","P",648.6,0,null,50.0,"d"],[50.0,692.4,"c","p","Bento, 2016","P",679.0,0,null,50.0,"d"],[25.0,267.0,"o","p","Braga, 2018","P",null,0,"nao_declarado",50.0,"d"],[118.1,597.24,"o","p","Isaia, 2021","P",null,0,"cp_v_ari",100.0,"d"],[80.1,377.41,"s","p","Isaia, 2021","P",null,0,null,100.0,"d"],[56.3,325.09,"s","p","Isaia, 2021","P",null,0,null,100.0,"d"],[70.2,361.27,"s","p","Isaia, 2021","P",null,0,null,100.0,"d"],[28.0,212.83,"s","p","Isaia, 2021","P",null,0,null,4.0,"d"],[31.3,250.3,"s","p","Isaia, 2021","P",null,0,null,29.0,"d"],[25.0,265.22,"o","p","Navarro-Rubio et al., 2019","P",null,0,"nao_declarado",50.0,"d"],[29.34,379.22,"o","p","Ankur & Singh, 2024","P",null,0,"is_opc_grau",50.0,"p"],[26.03,303.06,"s","p","Ankur & Singh, 2024","P",null,0,null,50.0,"p"],[52.7,485.0,"o","p","Assunção, 2020","P",null,0,"nao_declarado",50.0,"d"],[48.4,417.6,"o","p","Assunção, 2020","P",null,0,"nao_declarado",50.0,"d"],[30.0,365.0,"o","p","Cong et al., 2024","P",364.19,0,"portland_sem_tipo",50.0,"d"],[40.0,352.31,"o","p","Cong et al., 2024","P",351.5,0,"portland_sem_tipo",50.0,"d"],[50.0,375.9,"o","p","Cong et al., 2024","P",375.09,0,"portland_sem_tipo",50.0,"d"],[30.0,478.3,"o","s","Corti & Muciaccia, 2023","P",null,0,"nao_declarado",50.0,"n"],[43.0,101.7,"l","p","Di Maria et al., 2020","N",-110.8,0,null,50.0,"n"],[43.0,71.8,"l","p","Di Maria et al., 2020","N",-140.7,0,null,50.0,"n"],[43.0,90.0,"l","p","Di Maria et al., 2020","N",-122.4,0,null,50.0,"n"],[33.9,380.0,"o","p","Habibi et al., 2024","P",null,0,"astm_type_ii",37.9,"d"],[33.4,297.0,"r","p","Habibi et al., 2024","P",null,0,null,53.7,"d"],[56.8,311.6,"o","p","Hafez et al., 2024","P",null,0,"cem_i",50.0,"d"],[65.8,386.6,"o","p","Hafez et al., 2024","P",null,0,"cem_i",50.0,"d"],[49.12,218.8,"s","p","Hafez et al., 2024","P",null,0,null,50.0,"d"],[57.9,290.7,"s","p","Hafez et al., 2024","P",null,0,null,50.0,"d"],[86.3,1100.0,"u","p","Choi et al., 2023","P",null,0,null,50.0,"p"],[90.1,1170.0,"u","p","Choi et al., 2023","P",null,0,null,50.0,"p"],[35.0,795.8,"c","p","Sahmenko et al., 2021","P",null,0,null,50.0,"n"],[46.44,96.2,"g","p","Sposito, 2024","N",null,0,null,50.0,"n"],[97.21,108.0,"g","p","Sposito, 2024","N",null,0,null,50.0,"n"],[28.0,296.2,"o","p","Guaygua et al., 2024","P",null,0,"nao_declarado",50.0,"d"],[28.0,298.1,"o","p","Guaygua et al., 2024","P",null,0,"nao_declarado",50.0,"d"],[28.0,299.7,"o","p","Guaygua et al., 2024","P",null,0,"nao_declarado",50.0,"d"],[28.0,294.8,"o","p","Guaygua et al., 2024","P",null,0,"nao_declarado",50.0,"d"],[24.0,309.0,"s","p","Kim & Tae, 2016","P",null,0,null,50.0,"p"],[29.6,342.28,"o","p","Kim et al., 2016","P",null,0,"portland_sem_tipo",50.0,"p"],[24.0,315.94,"s","p","Kim et al., 2016","P",null,0,null,50.0,"p"],[24.0,314.57,"s","p","Kim et al., 2016","P",null,0,null,50.0,"p"],[38.6,263.24,"s","p","Kim et al., 2016","P",null,0,null,50.0,"p"],[33.2,259.14,"s","p","Kim et al., 2016","P",null,0,null,50.0,"p"],[59.18,449.06,"o","s","Li et al., 2024","P",null,0,"gb_po",50.0,"p"],[56.71,325.07,"s","s","Li et al., 2024","P",null,0,null,50.0,"p"],[50.0,561.6,"o","s","Ma et al., 2021","P",null,0,"nao_declarado",75.0,"n"],[33.0,359.99,"s","p","Manan et al., 2025","P",null,0,null,50.0,"p"],[21.0,367.0,"o","p","Archila et al., 2018","P",null,0,"nao_declarado",50.0,"n"],[21.0,345.0,"o","p","Archila et al., 2018","P",null,0,"nao_declarado",50.0,"n"],[40.0,770.9,"c","p","Martinez-Munoz et al., 2021","P",770.9,1,null,75.0,"n"],[40.0,792.3,"c","p","Martinez-Munoz et al., 2021","P",792.3,1,null,75.0,"n"],[40.0,749.8,"c","p","Martinez-Munoz et al., 2021","P",749.8,1,null,75.0,"n"],[60.0,351.76,"o","p","Menegatti et al., 2022","P",null,0,"cem_i",50.0,"d"],[60.0,352.43,"r","p","Menegatti et al., 2022","P",333.45,0,null,50.0,"d"],[26.1,807.0,"o","p","Mir et al., 2022","P",null,0,"portland_sem_tipo",50.0,"p"],[30.0,1800.98,"g","p","Mir et al., 2022","N",null,0,null,50.0,"p"],[56.5,1631.9,"g","p","Mir et al., 2022","N",null,0,null,50.0,"p"],[52.3,1811.14,"g","p","Mir et al., 2022","N",null,0,null,50.0,"p"],[124.1,410.0,"u","s","Nassar et al., 2025","P",null,0,null,50.0,"p"],[121.3,399.0,"r","s","Nassar et al., 2025","P",null,0,null,50.0,"p"],[98.2,362.0,"r","s","Nassar et al., 2025","P",null,0,null,50.0,"p"],[123.4,414.0,"r","s","Nassar et al., 2025","P",null,0,null,50.0,"p"],[115.2,387.0,"r","s","Nassar et al., 2025","P",null,0,null,50.0,"p"],[48.41,574.03,"o","p","Onn et al., 2019","P",null,0,"astm_type_i",50.0,"p"],[35.61,209.0,"s","p","Onn et al., 2019","P",null,0,null,50.0,"p"],[38.29,573.21,"o","p","Onn et al., 2019","P",null,0,"astm_type_i",50.0,"p"],[26.05,207.0,"s","p","Onn et al., 2019","P",null,0,null,50.0,"p"],[25.0,420.0,"o","s","Paik et al., 2019","P",null,0,"nao_declarado",50.0,"n"],[25.0,420.0,"o","s","Paik et al., 2019","P",null,0,"nao_declarado",50.0,"n"],[24.0,420.0,"o","s","Paik & Na, 2019","P",null,0,"nao_declarado",50.0,"c"],[24.0,420.0,"o","s","Paik & Na, 2019","P",null,0,"nao_declarado",50.0,"c"],[24.0,432.0,"o","s","Paik & Na, 2019","P",null,0,"nao_declarado",30.0,"c"],[24.0,429.4,"o","s","Paik & Na, 2019","P",null,0,"nao_declarado",30.0,"c"],[24.0,427.0,"o","s","Paik & Na, 2019","P",null,0,"nao_declarado",30.0,"c"],[49.5,352.65,"o","p","Pavlu et al., 2019","P",null,0,"cem_i",50.0,"n"],[25.0,477.4,"o","p","Pedroso et al., 2024","P",null,0,"nao_declarado",50.0,"n"],[25.0,483.1,"o","p","Pedroso et al., 2024","P",null,0,"nao_declarado",50.0,"n"],[20.0,672.0,"c","p","Pujadas-Gispert et al., 2021","P",null,0,null,50.0,"d"],[35.0,494.0,"o","p","Sanchez-Pantoja et al., 2023","P",null,0,"cem_i",50.0,"p"],[40.0,248.95,"c","p","Sandagomika et al., 2024","P",null,0,null,50.0,"n"],[25.0,391.3,"o","p","Sbahieh et al., 2023","P",null,0,"portland_sem_tipo",50.0,"p"],[58.1,518.0,"s","p","Soltanzadeh et al., 2022","P",null,0,null,50.0,"p"],[55.54,491.0,"r","p","Soltanzadeh et al., 2022","P",null,0,null,50.0,"p"],[55.12,482.0,"r","p","Soltanzadeh et al., 2022","P",null,0,null,50.0,"p"],[52.03,466.0,"r","p","Soltanzadeh et al., 2022","P",null,0,null,50.0,"p"],[20.0,239.4,"o","p","Sombrio, 2015","P",null,0,"nao_declarado",50.0,"n"],[71.07,452.0,"r","s","Starczyk-Kolbyk, 2024","P",null,0,null,50.0,"n"],[71.9,318.0,"o","p","Teply et al., 2018","P",null,0,"cem_i",125.0,"d"],[47.2,312.0,"s","p","Teply et al., 2018","P",null,0,null,73.0,"d"],[70.5,344.0,"s","p","Teply et al., 2018","P",null,0,null,151.0,"d"],[150.0,700.0,"u","s","Rai & Wille, 2025","P",null,0,null,376.0,"d"],[150.0,743.0,"u","s","Rai & Wille, 2025","P",null,0,null,383.0,"d"],[150.0,610.0,"u","s","Rai & Wille, 2025","P",null,0,null,147.0,"d"],[30.0,246.0,"o","s","Simões et al., 2021","P",null,0,"portland_sem_tipo",50.0,"n"],[30.0,244.0,"r","s","Simões et al., 2021","P",null,0,null,50.0,"n"],[56.0,302.8,"s","p","Rathnarajan et al., 2025","P",null,0,null,50.0,"p"],[25.0,269.0,"o","s","Zhang et al., 2018","P",null,0,"cem_i",50.0,"n"],[35.0,306.0,"o","s","Zhang et al., 2018","P",null,0,"cem_i",50.0,"n"],[45.0,344.0,"o","s","Zhang et al., 2018","P",null,0,"cem_i",50.0,"n"],[80.0,284.0,"s","s","Zhang et al., 2018","P",null,0,null,50.0,"n"],[90.0,317.0,"s","s","Zhang et al., 2018","P",null,0,null,50.0,"n"],[100.0,350.0,"s","s","Zhang et al., 2018","P",null,0,null,50.0,"n"],[160.0,482.0,"u","s","Zhang et al., 2018","P",null,0,null,50.0,"n"],[170.0,511.0,"u","s","Zhang et al., 2018","P",null,0,null,50.0,"n"],[180.0,539.0,"u","s","Zhang et al., 2018","P",null,0,null,50.0,"n"],[54.82,460.1,"s","p","Cunningham et al., 2025","P",459.5,0,null,50.0,"p"],[53.9,569.0,"o","p","Celik et al., 2015","P",null,0,"astm_type_i_ii",50.0,"p"],[43.2,487.0,"s","p","Celik et al., 2015","P",null,0,null,50.0,"p"],[33.6,434.0,"s","p","Celik et al., 2015","P",null,0,null,50.0,"p"],[51.0,412.0,"s","p","Celik et al., 2015","P",null,0,null,50.0,"p"],[41.6,311.0,"s","p","Celik et al., 2015","P",null,0,null,50.0,"p"],[37.5,333.0,"s","p","Celik et al., 2015","P",null,0,null,50.0,"p"],[33.9,282.0,"s","p","Celik et al., 2015","P",null,0,null,50.0,"p"],[26.0,232.0,"s","p","Celik et al., 2015","P",null,0,null,50.0,"p"],[20.6,183.0,"s","p","Celik et al., 2015","P",null,0,null,50.0,"p"],[36.3,332.0,"s","p","Celik et al., 2015","P",null,0,null,50.0,"p"],[31.5,281.0,"s","p","Celik et al., 2015","P",null,0,null,50.0,"p"],[28.9,231.0,"s","p","Celik et al., 2015","P",null,0,null,50.0,"p"],[20.6,182.0,"s","p","Celik et al., 2015","P",null,0,null,50.0,"p"],[31.7,242.0,"s","p","Jin et al., 2025","P",null,0,null,50.0,"p"],[34.0,267.0,"s","p","Jin et al., 2025","P",null,0,null,50.0,"p"],[34.5,276.0,"s","p","Jin et al., 2025","P",null,0,null,50.0,"p"],[37.2,279.0,"s","p","Jin et al., 2025","P",null,0,null,50.0,"p"],[38.4,298.0,"s","p","Jin et al., 2025","P",null,0,null,50.0,"p"],[43.5,283.0,"s","p","Jin et al., 2025","P",null,0,null,50.0,"p"],[46.2,300.0,"s","p","Jin et al., 2025","P",null,0,null,50.0,"p"],[46.3,303.0,"s","p","Jin et al., 2025","P",null,0,null,50.0,"p"],[42.1,261.0,"s","p","Jin et al., 2025","P",null,0,null,50.0,"p"],[40.0,270.0,"s","p","Jin et al., 2025","P",null,0,null,50.0,"p"],[40.0,280.0,"s","p","Jin et al., 2025","P",null,0,null,50.0,"p"],[40.2,286.0,"s","p","Jin et al., 2025","P",null,0,null,50.0,"p"],[32.4,399.8,"o","p","Cordoba et al., 2023","P",null,0,"cem_i",50.0,"p"],[37.4,350.2,"s","p","Cordoba et al., 2023","P",null,0,null,50.0,"p"],[28.3,355.8,"s","p","Cordoba et al., 2023","P",null,0,null,50.0,"p"],[47.1,378.6,"s","p","Cordoba et al., 2023","P",null,0,null,50.0,"p"],[38.5,322.0,"s","p","Cordoba et al., 2023","P",null,0,null,50.0,"p"],[28.0,279.5,"s","p","Cordoba et al., 2023","P",null,0,null,50.0,"p"],[45.0,380.6,"s","p","Cordoba et al., 2023","P",null,0,null,50.0,"p"],[35.4,323.5,"s","p","Cordoba et al., 2023","P",null,0,null,50.0,"p"],[23.1,280.7,"s","p","Cordoba et al., 2023","P",null,0,null,50.0,"p"],[32.8,322.6,"s","p","Cordoba et al., 2023","P",null,0,null,50.0,"p"],[32.6,341.7,"s","p","Cordoba et al., 2023","P",null,0,null,50.0,"p"],[34.1,350.5,"s","p","Cordoba et al., 2023","P",null,0,null,50.0,"p"],[40.0,395.0,"o","s","Alsalman et al., 2021","P",null,0,"astm_type_i",50.0,"p"],[40.0,108.0,"g","s","Alsalman et al., 2021","N",null,0,null,50.0,"p"],[65.0,435.0,"s","s","Alsalman et al., 2021","P",null,0,null,50.0,"p"],[58.5,259.0,"g","s","Alsalman et al., 2021","N",null,0,null,50.0,"p"],[105.0,247.0,"s","s","Alsalman et al., 2021","P",null,0,null,50.0,"p"],[106.0,174.0,"g","s","Alsalman et al., 2021","N",null,0,null,50.0,"p"],[102.0,313.0,"g","s","Alsalman et al., 2021","N",null,0,null,50.0,"p"],[94.4,326.0,"g","p","Grengg et al., 2024","N",null,0,null,50.0,"p"],[35.9,215.4,"l","p","Abu-Ennab et al., 2022","N",null,0,null,50.0,"n"],[30.12,307.74,"r","p","Sharma & Singh, 2023","P",null,0,null,50.0,"p"],[51.0,273.81,"s","p","Thorne et al., 2024","P",null,0,null,50.0,"p"],[33.6,287.9,"s","p","Thorne et al., 2024","P",null,0,null,50.0,"p"],[53.9,498.87,"o","p","Thorne et al., 2024","P",null,0,"cem_i",50.0,"p"],[38.72,1200.0,"o","p","Du et al., 2024","P",null,0,"cem_i",50.0,"p"],[21.1,603.44,"r","p","Du et al., 2024","P",null,0,null,50.0,"p"],[32.0,770.9,"c","p","Villalba et al., 2024","P",null,0,null,50.0,"d"],[32.0,798.5,"c","p","Villalba et al., 2024","P",null,0,null,50.0,"d"],[27.9,184.8,"g","s","Narayanaswamy et al., 2020","N",null,0,null,50.0,"n"],[22.0,488.0,"g","p","Khan et al., 2023","N",null,0,null,50.0,"n"],[24.9,595.6,"o","p","Khan et al., 2023","P",null,0,"cem_ii",50.0,"n"],[20.0,328.0,"o","s","Luca et al., 2023","P",null,0,"portland_sem_tipo",50.0,"p"],[25.0,265.22,"o","p","Galan-Marin et al., 2015","P",null,0,"nao_declarado",50.0,"c"],[69.0,345.0,"o","p","Nath et al., 2018","P",null,0,"as_gp",18.0,"d"],[73.0,269.0,"s","p","Nath et al., 2018","P",null,0,null,29.0,"d"],[66.0,269.0,"s","p","Nath et al., 2018","P",null,0,null,29.0,"d"],[45.0,694.0,"o","p","Souto-Martinez et al., 2018","P",563.9,0,"branco",25.0,"d"],[25.0,475.2,"c","s","Moncaster et al., 2018","P",null,0,null,50.0,"n"],[40.0,432.0,"o","s","Moncaster et al., 2018","P",null,0,"nao_declarado",50.0,"n"],[31.0,585.5,"c","p","Amiri et al., 2021","P",null,0,null,50.0,"c"],[27.0,258.58,"o","p","Oh et al., 2023","P",null,0,"nao_declarado",50.0,"d"],[35.0,382.4,"o","p","Zhao et al., 2021","P",null,0,"portland_sem_tipo",100.0,"d"],[40.0,334.9,"o","p","Zhao et al., 2021","P",null,0,"portland_sem_tipo",100.0,"d"],[47.61,359.1,"o","p","Dadd et al., 2025","P",null,0,"as_gp",50.0,"p"],[34.7,314.1,"s","p","Smith & Durham, 2016","P",null,0,null,50.0,"n"],[38.3,296.1,"s","p","Smith & Durham, 2016","P",null,0,null,50.0,"n"],[36.5,278.0,"s","p","Smith & Durham, 2016","P",null,0,null,50.0,"n"],[31.7,241.8,"s","p","Smith & Durham, 2016","P",null,0,null,50.0,"n"],[32.9,413.83,"o","p","Di Sarno et al., 2024","P",null,0,"cem_i",50.0,"p"],[31.8,413.83,"o","p","Di Sarno et al., 2024","P",348.09,0,"cem_i",50.0,"p"],[33.0,175.0,"l","p","Grist et al., 2015","N",null,0,null,50.0,"p"],[33.0,135.0,"l","p","Grist et al., 2015","N",null,0,null,50.0,"p"],[33.0,95.0,"l","p","Grist et al., 2015","N",null,0,null,50.0,"p"],[33.0,265.0,"o","p","Grist et al., 2015","P",null,0,"cem_i",50.0,"p"],[33.0,160.0,"s","p","Grist et al., 2015","P",null,0,null,50.0,"p"],[49.0,195.0,"l","p","Grist et al., 2015","N",null,0,null,50.0,"p"],[49.0,345.0,"o","p","Grist et al., 2015","P",null,0,"cem_i",50.0,"p"],[49.0,235.0,"s","p","Grist et al., 2015","P",null,0,null,50.0,"p"],[40.5,260.4,"o","p","Marinkovic et al., 2017","P",null,0,"cem_ii_a",50.0,"d"],[42.0,197.1,"s","p","Marinkovic et al., 2017","P",null,0,null,50.0,"d"],[40.7,134.2,"g","p","Marinkovic et al., 2017","N",null,0,null,50.0,"d"],[42.1,266.3,"r","p","Marinkovic et al., 2017","P",null,0,null,50.0,"d"],[40.5,196.5,"r","p","Marinkovic et al., 2017","P",null,0,null,50.0,"d"],[50.0,345.0,"g","p","Teh et al., 2017","N",null,0,null,50.0,"p"],[50.0,291.0,"g","p","Teh et al., 2017","N",null,0,null,50.0,"p"],[50.0,508.9,"o","p","Teh et al., 2017","P",null,0,"portland_sem_tipo",50.0,"p"],[35.0,432.0,"o","p","Gutierreza et al., 2017","P",null,0,"astm_c150",36.4,"d"],[35.0,408.0,"o","p","Gutierreza et al., 2017","P",null,0,"nc_cuba",64.9,"d"],[25.0,301.0,"o","p","Gutierreza et al., 2017","P",null,0,"nc_cuba",100.0,"d"],[21.0,257.0,"o","p","DeRousseau et al., 2020","P",174.8,0,"portland_sem_tipo",50.0,"p"],[21.0,220.0,"s","p","DeRousseau et al., 2020","P",144.8,0,null,50.0,"p"],[32.0,651.2,"o","p","Abdulkareem et al., 2021","P",null,0,"nao_declarado",40.0,"d"],[25.0,370.0,"o","p","Haigh et al., 2024","P",null,0,"as_gp",50.0,"n"],[20.0,360.0,"r","p","Haigh et al., 2024","P",null,0,null,50.0,"n"],[21.0,343.0,"r","p","Haigh et al., 2024","P",null,0,null,50.0,"n"],[25.93,234.0,"s","s","Momotaz et al., 2023","P",null,0,null,40.0,"c"],[27.85,276.1,"r","s","Momotaz et al., 2023","P",238.0,0,null,40.0,"c"],[25.23,317.8,"r","s","Momotaz et al., 2023","P",244.0,0,null,40.0,"c"],[27.68,347.7,"r","s","Momotaz et al., 2023","P",236.0,0,null,40.0,"c"],[27.33,377.5,"r","s","Momotaz et al., 2023","P",228.0,0,null,40.0,"c"],[26.55,222.4,"r","s","Momotaz et al., 2023","P",65.7,0,null,40.0,"c"],[28.15,275.1,"r","s","Momotaz et al., 2023","P",88.3,0,null,40.0,"c"],[28.51,324.0,"r","s","Momotaz et al., 2023","P",109.0,0,null,40.0,"c"],[27.72,354.9,"r","s","Momotaz et al., 2023","P",110.0,0,null,40.0,"c"],[28.12,385.8,"r","s","Momotaz et al., 2023","P",111.0,0,null,40.0,"c"],[38.7,475.0,"o","p","Bayat et al., 2024","P",null,0,"cem_i",100.0,"d"],[38.1,457.0,"s","p","Bayat et al., 2024","P",null,0,null,100.0,"d"],[37.8,439.0,"s","p","Bayat et al., 2024","P",null,0,null,100.0,"d"],[36.4,422.0,"s","p","Bayat et al., 2024","P",null,0,null,100.0,"d"],[37.6,407.0,"s","p","Bayat et al., 2024","P",null,0,null,100.0,"d"],[37.5,371.0,"s","p","Bayat et al., 2024","P",null,0,null,100.0,"d"],[31.1,337.0,"s","p","Bayat et al., 2024","P",null,0,null,100.0,"d"],[36.0,370.0,"s","p","Bayat et al., 2024","P",null,0,null,100.0,"d"],[32.8,335.0,"s","p","Bayat et al., 2024","P",null,0,null,100.0,"d"],[30.6,300.0,"s","p","Bayat et al., 2024","P",null,0,null,100.0,"d"],[62.45,611.86,"o","s","Celikten & Baran, 2024","P",null,0,"cem_i",50.0,"p"],[62.95,582.59,"s","s","Celikten & Baran, 2024","P",null,0,null,50.0,"p"],[63.55,553.32,"s","s","Celikten & Baran, 2024","P",null,0,null,50.0,"p"],[68.65,524.04,"s","s","Celikten & Baran, 2024","P",null,0,null,50.0,"p"],[59.8,494.77,"s","s","Celikten & Baran, 2024","P",null,0,null,50.0,"p"],[57.85,465.5,"s","s","Celikten & Baran, 2024","P",null,0,null,50.0,"p"],[20.0,113.3,"s","s","Hafez et al., 2023","P",null,0,null,50.0,"p"],[30.0,132.6,"s","s","Hafez et al., 2023","P",null,0,null,50.0,"p"],[40.0,137.3,"s","s","Hafez et al., 2023","P",null,0,null,50.0,"p"],[50.0,155.2,"s","s","Hafez et al., 2023","P",null,0,null,50.0,"p"],[60.0,163.0,"s","s","Hafez et al., 2023","P",null,0,null,50.0,"p"],[70.0,173.6,"s","s","Hafez et al., 2023","P",null,0,null,50.0,"p"],[80.0,201.4,"s","s","Hafez et al., 2023","P",null,0,null,50.0,"p"],[143.0,709.9,"u","p","Joachim & Oettel, 2024","P",null,0,null,50.0,"p"],[133.6,914.72,"u","p","Joachim & Oettel, 2024","P",null,0,null,50.0,"p"],[114.4,713.7,"u","p","Joachim & Oettel, 2024","P",null,0,null,50.0,"p"],[106.4,716.65,"u","p","Joachim & Oettel, 2024","P",null,0,null,50.0,"p"],[105.2,715.48,"u","p","Joachim & Oettel, 2024","P",null,0,null,50.0,"p"],[36.08,365.87,"o","s","Raveendran & Krishnan, 2025","P",null,0,"is_opc_grau",50.0,"p"],[41.0,366.14,"s","s","Raveendran & Krishnan, 2025","P",null,0,null,50.0,"p"],[43.28,366.4,"s","s","Raveendran & Krishnan, 2025","P",null,0,null,50.0,"p"],[40.0,366.67,"s","s","Raveendran & Krishnan, 2025","P",null,0,null,50.0,"p"],[38.5,356.35,"s","s","Raveendran & Krishnan, 2025","P",null,0,null,50.0,"p"],[41.02,340.41,"s","s","Raveendran & Krishnan, 2025","P",null,0,null,50.0,"p"],[33.64,330.0,"s","s","Raveendran & Krishnan, 2025","P",null,0,null,50.0,"p"],[49.02,341.11,"s","s","Raveendran & Krishnan, 2025","P",null,0,null,50.0,"p"],[20.0,228.76,"o","s","Xu et al., 2024","P",null,0,"nao_declarado",25.0,"d"],[25.0,250.76,"o","s","Xu et al., 2024","P",null,0,"nao_declarado",25.0,"d"],[30.0,280.03,"o","s","Xu et al., 2024","P",null,0,"nao_declarado",25.0,"d"],[40.0,280.07,"o","s","Xu et al., 2024","P",null,0,"nao_declarado",25.0,"d"],[50.0,371.66,"o","s","Xu et al., 2024","P",null,0,"nao_declarado",25.0,"d"],[35.0,405.8,"r","p","Yu et al., 2024","P",null,0,null,50.0,"n"],[35.1,412.4,"r","p","Yu et al., 2024","P",null,0,null,50.0,"n"],[35.0,411.6,"r","p","Yu et al., 2024","P",null,0,null,50.0,"n"],[35.0,411.4,"r","p","Yu et al., 2024","P",null,0,null,50.0,"n"],[35.0,411.6,"r","p","Yu et al., 2024","P",null,0,null,50.0,"n"],[35.0,402.1,"s","p","Yu et al., 2024","P",null,0,null,50.0,"n"],[35.1,395.1,"s","p","Yu et al., 2024","P",null,0,null,50.0,"n"],[35.1,390.3,"s","p","Yu et al., 2024","P",null,0,null,50.0,"n"],[35.0,385.4,"s","p","Yu et al., 2024","P",null,0,null,50.0,"n"],[41.51,273.38,"s","s","Badgujar, 2023","P",null,0,null,50.0,"p"],[39.24,272.42,"r","s","Badgujar, 2023","P",271.45,0,null,50.0,"p"],[41.36,271.93,"r","s","Badgujar, 2023","P",270.48,0,null,50.0,"p"],[43.29,271.45,"r","s","Badgujar, 2023","P",269.51,0,null,50.0,"p"],[40.86,270.96,"r","s","Badgujar, 2023","P",268.54,0,null,50.0,"p"],[38.29,270.48,"r","s","Badgujar, 2023","P",267.57,0,null,50.0,"p"],[20.0,369.0,"o","p","Rondinel-Oviedo, 2024","P",369.0,1,"portland_sem_tipo",100.0,"d"],[35.0,466.4,"c","p","Horakova et al., 2019","P",null,0,null,46.8,"d"],[90.0,656.3,"c","p","Horakova et al., 2019","P",null,0,null,380.6,"d"],[90.0,594.2,"c","p","Horakova et al., 2019","P",null,0,null,380.4,"d"],[36.6,280.1,"o","p","Pesta et al., 2019","P",null,0,"cem_i",50.0,"n"],[25.4,271.1,"r","p","Pesta et al., 2019","P",null,0,null,50.0,"n"],[29.3,278.5,"r","p","Pesta et al., 2019","P",null,0,null,50.0,"n"],[37.8,254.2,"s","p","Pesta et al., 2019","P",null,0,null,50.0,"n"],[35.0,263.9,"r","p","Pesta et al., 2019","P",null,0,null,50.0,"n"],[32.2,304.4,"r","p","Pesta et al., 2019","P",null,0,null,50.0,"n"],[20.0,239.19,"o","p","Lu et al., 2019","P",null,0,"nao_declarado",50.0,"d"],[30.0,346.95,"o","p","Lu et al., 2019","P",null,0,"nao_declarado",50.0,"d"],[20.3,221.0,"o","p","Coral et al., 2025","P",null,0,"nao_declarado",50.0,"n"],[61.1,432.0,"o","p","Tian et al., 2024","P",null,0,"gb_po",50.0,"p"],[65.4,392.0,"s","p","Tian et al., 2024","P",null,0,null,50.0,"p"],[64.7,364.2,"o","p","Radovic et al., 2022","P",null,0,"cem_i",50.0,"d"],[25.0,463.1,"o","p","Salandin et al., 2022","P",null,0,"portland_sem_tipo",50.0,"n"],[27.6,313.72,"o","p","Acosta-Calderon et al., 2022","P",null,0,"astm_c1157",50.0,"p"],[29.3,313.74,"o","p","Acosta-Calderon et al., 2022","P",null,0,"astm_c1157",50.0,"p"],[27.2,315.08,"o","p","Acosta-Calderon et al., 2022","P",null,0,"astm_c1157",50.0,"p"],[30.0,295.0,"o","p","Wang et al., 2020","P",null,0,"nao_declarado",50.0,"d"],[140.0,600.0,"u","s","Eltantawi et al., 2024","P",null,0,null,50.0,"p"],[132.7,360.0,"g","s","Eltantawi et al., 2024","N",null,0,null,50.0,"p"],[43.2,274.0,"o","p","Pushkar et al., 2022","P",null,0,"portland_sem_tipo",50.0,"c"],[39.11,350.0,"g","s","Kanagaraj et al., 2022","N",null,0,null,50.0,"p"],[20.0,255.0,"o","p","Abouhamad & Abu-Hamd, 2021","P",null,0,"nao_declarado",50.0,"d"],[30.0,335.0,"o","p","Abouhamad & Abu-Hamd, 2021","P",null,0,"nao_declarado",50.0,"d"],[46.48,695.3,"s","s","Zhu et al., 2023","P",null,0,null,50.0,"p"],[43.86,694.6,"r","s","Zhu et al., 2023","P",null,0,null,50.0,"p"],[36.22,693.3,"r","s","Zhu et al., 2023","P",null,0,null,50.0,"p"],[30.48,693.2,"r","s","Zhu et al., 2023","P",null,0,null,50.0,"p"],[25.87,691.8,"r","s","Zhu et al., 2023","P",null,0,null,50.0,"p"],[25.0,231.4,"s","s","Momotaz et al., 2022","P",null,0,null,40.0,"c"],[25.0,222.4,"r","s","Momotaz et al., 2022","P",65.0,0,null,40.0,"c"],[25.0,377.5,"r","s","Momotaz et al., 2022","P",225.6,0,null,40.0,"c"],[25.0,385.8,"r","s","Momotaz et al., 2022","P",109.8,0,null,40.0,"c"],[25.0,199.92,"o","p","Huber et al., 2024","P",null,0,"nao_declarado",100.0,"d"],[30.0,219.12,"o","p","Huber et al., 2024","P",null,0,"nao_declarado",100.0,"d"],[30.0,321.3,"o","s","Zheng et al., 2023","P",null,0,"nao_declarado",50.0,"n"],[20.0,383.4,"c","p","Aryan et al., 2024","P",375.6,0,null,20.0,"d"],[52.1,3060.0,"l","p","Sinka et al., 2020","N",null,0,null,50.0,"p"],[75.2,1550.0,"l","p","Sinka et al., 2020","N",null,0,null,50.0,"p"],[88.6,1030.0,"l","p","Sinka et al., 2020","N",null,0,null,50.0,"p"],[30.0,138.24,"b","s","Ascione et al., 2024","N",-113.28,0,null,50.0,"n"],[42.25,437.0,"o","p","Islam et al., 2024","P",null,0,"astm_type_i",50.0,"p"],[33.8,366.0,"r","p","Islam et al., 2024","P",null,0,null,50.0,"p"],[48.25,419.0,"r","p","Islam et al., 2024","P",null,0,null,50.0,"p"],[20.0,247.69,"o","p","Huang et al., 2016","P",null,0,"nao_declarado",50.0,"n"],[25.0,267.69,"o","p","Huang et al., 2016","P",null,0,"nao_declarado",50.0,"n"],[30.0,287.69,"o","p","Huang et al., 2016","P",null,0,"nao_declarado",50.0,"n"],[35.0,307.69,"o","p","Huang et al., 2016","P",null,0,"nao_declarado",50.0,"n"],[40.0,327.69,"o","p","Huang et al., 2016","P",null,0,"nao_declarado",50.0,"n"],[50.0,367.69,"o","p","Huang et al., 2016","P",null,0,"nao_declarado",50.0,"n"],[80.0,685.7,"o","p","Bumanis et al., 2022","P",684.6,0,"cem_i",50.0,"p"],[25.0,525.0,"c","p","Dervishaj et al., 2024","P",505.3,0,null,50.0,"d"],[25.0,525.8,"c","p","Dervishaj et al., 2024","P",506.6,0,null,50.0,"d"],[32.0,420.0,"o","p","D'Orazio et al., 2023","P",null,0,"cem_ii_a",50.0,"n"],[32.0,418.0,"r","p","D'Orazio et al., 2023","P",310.0,0,null,50.0,"n"],[25.0,420.0,"o","p","D'Orazio et al., 2023","P",null,0,"cem_ii_a",50.0,"n"],[25.0,420.2,"r","p","D'Orazio et al., 2023","P",385.0,0,null,50.0,"n"],[58.0,791.67,"c","p","Haverkamp et al., 2025","P",791.67,1,null,100.0,"d"],[67.4,285.0,"o","p","Inman et al., 2017","P",null,0,"nao_declarado",60.0,"d"],[60.4,284.6,"o","p","Inman et al., 2017","P",null,0,"nao_declarado",60.0,"d"],[61.7,284.6,"o","p","Inman et al., 2017","P",null,0,"nao_declarado",60.0,"d"],[57.1,284.6,"o","p","Inman et al., 2017","P",null,0,"nao_declarado",60.0,"d"],[31.4,281.9,"o","p","Inman et al., 2017","P",null,0,"nao_declarado",60.0,"d"],[21.0,409.0,"o","s","Jang et al., 2022","P",null,0,"nao_declarado",50.0,"n"],[21.0,419.0,"o","s","Jang et al., 2022","P",null,0,"nao_declarado",50.0,"n"],[24.0,414.0,"o","s","Jang et al., 2022","P",null,0,"nao_declarado",50.0,"n"],[24.0,429.0,"o","s","Jang et al., 2022","P",null,0,"nao_declarado",50.0,"n"],[30.0,230.0,"o","p","Jayasinghe et al., 2021","P",null,0,"nao_declarado",50.0,"n"],[32.0,240.0,"o","p","Jayasinghe et al., 2021","P",null,0,"nao_declarado",50.0,"n"],[24.0,299.0,"s","p","Kim & Chae, 2016","P",null,0,null,50.0,"p"],[24.0,331.0,"o","p","Kim & Chae, 2016","P",null,0,"portland_sem_tipo",50.0,"p"],[24.0,300.0,"s","p","Kim & Chae, 2016","P",null,0,null,50.0,"p"],[24.0,269.0,"s","p","Kim & Chae, 2016","P",null,0,null,50.0,"p"],[24.0,239.0,"s","p","Kim & Chae, 2016","P",null,0,null,50.0,"p"],[24.0,340.9,"s","p","Kim et al., 2016","P",null,0,null,50.0,"p"],[24.0,225.7,"s","p","Kim et al., 2016","P",null,0,null,50.0,"p"],[30.0,134.59,"s","p","Kim et al., 2016","P",null,0,null,50.0,"n"],[30.0,247.83,"s","p","Kim et al., 2016","P",null,0,null,50.0,"n"],[45.5,178.7,"g","p","Kul et al., 2023","N",null,0,null,50.0,"n"],[66.2,251.4,"g","p","Kul et al., 2023","N",null,0,null,50.0,"n"],[61.9,302.8,"g","p","Kul et al., 2023","N",null,0,null,50.0,"n"],[51.1,258.9,"g","p","Li et al., 2024","N",null,0,null,50.0,"p"],[51.1,469.3,"o","p","Li et al., 2024","P",null,0,"cem_i",50.0,"p"],[36.21,362.02,"o","s","Li et al., 2024","P",null,0,"gb_po",50.0,"p"],[33.42,361.71,"r","s","Li et al., 2024","P",null,0,null,50.0,"p"],[26.81,361.39,"r","s","Li et al., 2024","P",null,0,null,50.0,"p"],[25.54,360.88,"r","s","Li et al., 2024","P",null,0,null,50.0,"p"],[23.51,360.51,"r","s","Li et al., 2024","P",null,0,null,50.0,"p"],[40.56,362.79,"o","s","Li et al., 2024","P",null,0,"gb_po",50.0,"p"],[37.43,362.48,"r","s","Li et al., 2024","P",null,0,null,50.0,"p"],[29.2,362.16,"r","s","Li et al., 2024","P",null,0,null,50.0,"p"],[27.61,361.65,"r","s","Li et al., 2024","P",null,0,null,50.0,"p"],[26.12,361.28,"r","s","Li et al., 2024","P",null,0,null,50.0,"p"],[42.22,363.17,"o","s","Li et al., 2024","P",null,0,"gb_po",50.0,"p"],[39.23,362.86,"r","s","Li et al., 2024","P",null,0,null,50.0,"p"],[30.28,362.55,"r","s","Li et al., 2024","P",null,0,null,50.0,"p"],[28.21,362.04,"r","s","Li et al., 2024","P",null,0,null,50.0,"p"],[26.92,361.66,"r","s","Li et al., 2024","P",null,0,null,50.0,"p"],[20.0,208.98,"o","p","Li et al., 2024","P",null,0,"nao_declarado",50.0,"n"],[25.0,247.46,"o","p","Li et al., 2024","P",null,0,"nao_declarado",50.0,"n"],[30.0,277.82,"o","p","Li et al., 2024","P",null,0,"nao_declarado",50.0,"n"],[35.0,314.77,"o","p","Li et al., 2024","P",null,0,"nao_declarado",50.0,"n"],[40.0,348.04,"o","p","Li et al., 2024","P",null,0,"nao_declarado",50.0,"n"],[45.0,390.16,"o","p","Li et al., 2024","P",null,0,"nao_declarado",50.0,"n"],[30.0,270.88,"o","p","Matias de Paula Filho et al., 2024","P",null,0,"nao_declarado",50.0,"d"],[40.0,355.83,"o","p","Matias de Paula Filho et al., 2024","P",null,0,"nao_declarado",50.0,"d"],[50.0,429.0,"o","p","Matias de Paula Filho et al., 2024","P",null,0,"nao_declarado",50.0,"d"],[25.0,521.5,"c","p","Pons et al., 2018","P",521.5,1,null,50.0,"d"],[25.0,213.7,"o","p","Pons et al., 2018","P",213.7,1,"nao_declarado",50.0,"d"],[25.0,134.9,"r","p","Sameer et al., 2020","P",null,0,null,50.0,"n"],[32.0,339.0,"o","p","Tait & Cheung, 2016","P",null,0,"cem_i",50.0,"c"],[32.0,227.0,"s","p","Tait & Cheung, 2016","P",null,0,null,50.0,"c"],[32.0,127.0,"s","p","Tait & Cheung, 2016","P",null,0,null,50.0,"c"],[45.0,528.38,"c","p","Zhang et al., 2023","P",468.22,0,null,60.0,"d"],[25.0,524.7,"o","p","Zhang et al., 2023","P",null,0,"portland_sem_tipo",75.0,"n"],[30.0,747.8,"c","s","Zhang & Zhang, 2023","P",null,0,null,50.0,"n"],[38.35,488.0,"o","p","Zheng et al., 2025","P",null,0,"portland_sem_tipo",100.0,"c"],[36.91,486.0,"r","p","Zheng et al., 2025","P",null,0,null,100.0,"c"],[33.0,485.0,"r","p","Zheng et al., 2025","P",null,0,null,100.0,"c"],[31.75,483.0,"r","p","Zheng et al., 2025","P",null,0,null,100.0,"c"],[32.13,473.0,"r","p","Zheng et al., 2025","P",null,0,null,100.0,"c"],[28.11,471.0,"r","p","Zheng et al., 2025","P",null,0,null,100.0,"c"],[26.95,470.0,"r","p","Zheng et al., 2025","P",null,0,null,100.0,"c"],[26.72,467.0,"r","p","Zheng et al., 2025","P",null,0,null,100.0,"c"],[26.04,468.0,"r","p","Zheng et al., 2025","P",null,0,null,100.0,"c"],[25.22,466.0,"r","p","Zheng et al., 2025","P",null,0,null,100.0,"c"],[25.37,465.0,"r","p","Zheng et al., 2025","P",null,0,null,100.0,"c"],[22.15,462.0,"r","p","Zheng et al., 2025","P",null,0,null,100.0,"c"],[52.0,314.0,"g","p","Almeida, 2024","N",null,0,null,50.0,"p"],[52.0,161.0,"g","p","Almeida, 2024","N",null,0,null,50.0,"p"],[52.0,281.0,"g","p","Almeida, 2024","N",null,0,null,50.0,"p"],[52.0,202.0,"g","p","Almeida, 2024","N",null,0,null,50.0,"p"],[52.0,317.0,"g","p","Almeida, 2024","N",null,0,null,50.0,"p"],[58.0,252.0,"g","p","Almeida, 2024","N",null,0,null,50.0,"p"],[58.0,232.0,"g","p","Almeida, 2024","N",null,0,null,50.0,"p"],[58.0,283.0,"g","p","Almeida, 2024","N",null,0,null,50.0,"p"],[58.0,235.0,"g","p","Almeida, 2024","N",null,0,null,50.0,"p"],[58.0,370.0,"g","p","Almeida, 2024","N",null,0,null,50.0,"p"],[50.0,133.0,"g","p","Almeida, 2024","N",null,0,null,50.0,"p"],[50.0,137.0,"g","p","Almeida, 2024","N",null,0,null,50.0,"p"],[50.0,200.0,"g","p","Almeida, 2024","N",null,0,null,50.0,"p"],[50.0,145.0,"g","p","Almeida, 2024","N",null,0,null,50.0,"p"],[50.0,312.0,"g","p","Almeida, 2024","N",null,0,null,50.0,"p"],[52.0,301.0,"o","p","Almeida, 2024","P",null,0,"cp_iii",50.0,"p"],[52.0,306.0,"o","p","Almeida, 2024","P",null,0,"cp_iii",50.0,"p"],[52.0,312.0,"o","p","Almeida, 2024","P",null,0,"cp_iii",50.0,"p"],[52.0,316.0,"o","p","Almeida, 2024","P",null,0,"cp_iii",50.0,"p"],[52.0,406.0,"o","p","Almeida, 2024","P",null,0,"cp_iii",50.0,"p"],[51.0,353.0,"o","p","Almeida, 2024","P",null,0,"cp_i",50.0,"p"],[51.0,359.0,"o","p","Almeida, 2024","P",null,0,"cp_i",50.0,"p"],[51.0,365.0,"o","p","Almeida, 2024","P",null,0,"cp_i",50.0,"p"],[51.0,369.0,"o","p","Almeida, 2024","P",null,0,"cp_i",50.0,"p"],[51.0,473.0,"o","p","Almeida, 2024","P",null,0,"cp_i",50.0,"p"],[35.0,502.18,"o","p","Rigon, 2015","P",null,0,"cp_ii_f",50.0,"p"],[35.0,381.88,"s","p","Rigon, 2015","P",null,0,null,50.0,"p"],[35.0,545.4,"o","p","Rigon, 2015","P",null,0,"cp_ii_f",50.0,"p"],[35.0,503.48,"s","p","Rigon, 2015","P",null,0,null,50.0,"p"],[40.18,556.6,"o","p","Lyra, 2023","P",null,0,"cp_v_ari",50.0,"d"],[33.82,554.6,"s","p","Lyra, 2023","P",null,0,null,50.0,"d"],[33.57,531.7,"s","p","Lyra, 2023","P",528.3,0,null,50.0,"d"],[39.51,491.0,"s","p","Lyra, 2023","P",482.9,0,null,50.0,"d"],[34.08,442.6,"s","p","Lyra, 2023","P",423.5,0,null,50.0,"d"],[34.53,529.3,"s","p","Lyra, 2023","P",518.8,0,null,50.0,"d"],[41.16,490.5,"s","p","Lyra, 2023","P",469.6,0,null,50.0,"d"],[35.14,440.3,"s","p","Lyra, 2023","P",395.5,0,null,50.0,"d"],[24.4,1308.47,"l","p","Sposito, 2024","N",null,0,null,50.0,"n"],[26.3,1154.5,"l","p","Sposito, 2024","N",null,0,null,50.0,"n"],[25.0,248.8,"o","p","Boros, 2023","P",null,0,"nao_declarado",100.0,"c"],[30.0,347.6,"c","s","Asensio et al., 2023","P",null,0,null,75.0,"n"],[35.0,415.9,"c","s","Asensio et al., 2023","P",null,0,null,75.0,"n"],[42.2,367.0,"o","p","Sirico et al., 2024","P",null,0,"cem_ii_a",50.0,"p"],[44.9,360.0,"s","p","Sirico et al., 2024","P",360.0,1,null,50.0,"p"],[41.1,357.0,"s","p","Sirico et al., 2024","P",357.0,1,null,50.0,"p"],[39.1,353.0,"s","p","Sirico et al., 2024","P",353.0,1,null,50.0,"p"],[78.0,983.0,"o","p","Jones & Li, 2024","P",null,0,"nao_declarado",25.0,"d"],[35.0,405.0,"o","p","Jones & Li, 2024","P",null,0,"nao_declarado",25.0,"d"],[25.0,366.3,"o","p","Abdelaal et al., 2024","P",null,0,"portland_sem_tipo",50.0,"n"],[25.0,304.4,"s","p","Abdelaal et al., 2024","P",null,0,null,50.0,"n"],[25.0,230.3,"s","p","Abdelaal et al., 2024","P",null,0,null,50.0,"n"],[61.0,484.6,"r","p","Gillani et al., 2023","P",null,0,null,50.0,"p"],[65.0,484.6,"r","p","Gillani et al., 2023","P",null,0,null,50.0,"p"],[60.0,565.0,"o","p","Gillani et al., 2023","P",null,0,"is_opc_grau",50.0,"p"],[71.3,628.5,"o","p","Ali et al., 2023","P",null,0,"is_opc_grau",50.0,"p"],[51.5,358.4,"s","s","Kina, 2024","P",null,0,null,50.0,"p"],[52.6,361.8,"s","s","Kina, 2024","P",null,0,null,50.0,"p"],[30.0,345.0,"c","p","Colangelo et al., 2020","M",345.0,1,null,50.0,"d"],[20.0,320.52,"o","s","Yu et al., 2020","P",null,0,"nao_declarado",50.0,"n"],[25.0,358.56,"o","s","Yu et al., 2020","P",null,0,"nao_declarado",50.0,"n"],[32.0,412.06,"o","s","Yu et al., 2020","P",null,0,"nao_declarado",50.0,"n"],[40.0,496.12,"o","s","Yu et al., 2020","P",null,0,"portland_sem_tipo",50.0,"n"],[50.0,628.04,"o","s","Yu et al., 2020","P",null,0,"nao_declarado",50.0,"n"],[65.0,797.69,"o","s","Yu et al., 2020","P",null,0,"nao_declarado",50.0,"n"],[35.0,314.0,"o","p","Zieger et al., 2020","P",null,0,"portland_sem_tipo",50.0,"d"],[27.58,393.0,"s","p","Cai et al., 2022","P",null,0,null,60.0,"d"],[50.0,355.0,"g","s","Sandanayake et al., 2022","N",null,0,null,50.0,"p"],[20.0,250.0,"o","p","Li et al., 2023","P",112.5,0,"nao_declarado",50.0,"d"],[25.0,267.7,"o","p","Li et al., 2023","P",120.5,0,"nao_declarado",50.0,"d"],[30.0,287.7,"o","p","Li et al., 2023","P",129.5,0,"nao_declarado",50.0,"d"],[35.0,307.7,"o","p","Li et al., 2023","P",138.5,0,"nao_declarado",50.0,"d"],[40.0,327.7,"o","p","Li et al., 2023","P",147.5,0,"nao_declarado",50.0,"d"],[50.0,367.7,"o","p","Li et al., 2023","P",165.5,0,"nao_declarado",50.0,"d"],[30.0,334.9,"c","p","Habert et al., 2013","P",null,0,null,60.0,"d"],[50.0,445.23,"o","p","Garces et al., 2022","P",null,0,"cem_i",50.0,"n"],[50.0,344.75,"g","p","Garces et al., 2022","N",null,0,null,50.0,"n"],[50.0,333.93,"g","p","Garces et al., 2022","N",null,0,null,50.0,"n"],[50.0,380.43,"g","p","Garces et al., 2022","N",null,0,null,50.0,"n"],[50.0,369.62,"g","p","Garces et al., 2022","N",null,0,null,50.0,"n"],[45.4,1212.0,"o","p","Tefa et al., 2025","P",null,0,"cem_ii_b",50.0,"n"],[50.0,417.16,"g","p","Garces et al., 2021","N",null,0,null,50.0,"p"],[30.0,557.13,"c","p","Menna Barreto et al., 2021","P",546.95,0,null,27.35,"d"],[35.0,509.0,"o","p","Hussain et al., 2025","P",null,0,"nao_declarado",30.0,"c"],[35.2,403.0,"r","p","Jimenez et al., 2015","P",null,0,null,50.0,"p"],[44.0,566.0,"o","p","Teixeira et al., 2019","P",null,0,"cem_i",50.0,"p"],[29.1,381.8,"o","p","Oyebisi & Alomayri, 2022","P",null,0,"cem_ii",50.0,"p"],[34.5,427.2,"o","p","Oyebisi & Alomayri, 2022","P",null,0,"cem_ii",50.0,"p"],[45.9,540.6,"o","p","Oyebisi & Alomayri, 2022","P",null,0,"cem_ii",50.0,"p"],[134.2,768.4,"u","s","Guo et al., 2023","P",null,0,null,50.0,"p"],[127.6,771.0,"u","s","Guo et al., 2023","P",null,0,null,50.0,"p"],[118.3,656.0,"u","s","Guo et al., 2023","P",null,0,null,50.0,"p"],[28.0,331.36,"o","p","Lorika et al., 2023","P",null,0,"cem_ii_a",50.0,"p"],[29.1,298.84,"o","p","Lorika et al., 2023","P",null,0,"cem_ii_a",50.0,"p"],[46.5,356.0,"o","p","Kanagaraj et al., 2023","P",null,0,"portland_sem_tipo",50.0,"p"],[79.9,373.0,"s","p","Kanagaraj et al., 2023","P",null,0,null,50.0,"p"],[47.2,313.0,"g","p","Kanagaraj et al., 2023","N",null,0,null,50.0,"p"],[76.82,346.0,"g","p","Kanagaraj et al., 2023","N",null,0,null,50.0,"p"],[48.25,183.0,"s","p","Kanagaraj et al., 2023","P",null,0,null,50.0,"p"],[79.9,268.0,"s","p","Kanagaraj et al., 2023","P",null,0,null,50.0,"p"],[24.2,270.0,"o","p","Los Santos-Ortega et al., 2023","P",null,0,"cem_ii_a",50.0,"n"],[20.04,292.0,"r","p","Los Santos-Ortega et al., 2023","P",240.0,0,null,50.0,"n"],[57.06,412.0,"g","s","Kanagaraj et al., 2023","N",null,0,null,50.0,"d"],[52.9,253.0,"s","p","Mahdi et al., 2023","P",null,0,null,50.0,"p"],[29.8,267.0,"r","p","Mahdi et al., 2023","P",null,0,null,50.0,"p"],[20.7,268.0,"r","p","Mahdi et al., 2023","P",null,0,null,50.0,"p"],[28.6,813.06,"g","p","Gholampour et al., 2025","N",null,0,null,50.0,"p"],[44.1,848.53,"g","p","Gholampour et al., 2025","N",null,0,null,50.0,"p"],[62.9,914.0,"g","p","Gholampour et al., 2025","N",null,0,null,50.0,"p"],[30.6,923.63,"g","p","Gholampour et al., 2025","N",null,0,null,50.0,"p"],[47.5,959.11,"g","p","Gholampour et al., 2025","N",null,0,null,50.0,"p"],[65.6,1024.57,"g","p","Gholampour et al., 2025","N",null,0,null,50.0,"p"],[60.37,351.87,"g","s","Raj R et al., 2025","N",null,0,null,50.0,"p"],[59.23,511.0,"o","p","Hossain et al., 2021","P",null,0,"portland_sem_tipo",50.0,"p"],[63.0,446.0,"s","p","Hossain et al., 2021","P",null,0,null,50.0,"p"],[64.37,366.0,"s","p","Hossain et al., 2021","P",null,0,null,50.0,"p"],[70.7,429.0,"s","p","Hossain et al., 2021","P",null,0,null,50.0,"p"],[64.8,385.0,"s","p","Hossain et al., 2021","P",null,0,null,50.0,"p"],[44.79,184.0,"g","p","Irshidat et al., 2021","N",null,0,null,50.0,"p"],[21.94,559.69,"r","p","Luo et al., 2021","P",559.69,1,null,50.0,"n"],[50.13,483.25,"g","p","Luo et al., 2021","N",483.25,1,null,50.0,"n"],[23.0,612.9,"g","s","Damrongwiriyanupap et al., 2022","N",null,0,null,50.0,"p"],[46.0,612.92,"g","s","Damrongwiriyanupap et al., 2022","N",null,0,null,50.0,"p"],[31.0,365.71,"o","p","Goh et al., 2022","P",null,0,"portland_sem_tipo",50.0,"n"],[37.5,361.1,"r","p","Goh et al., 2022","P",null,0,null,50.0,"n"],[52.0,278.68,"s","p","Goh et al., 2022","P",null,0,null,50.0,"n"],[35.0,287.32,"g","p","Goh et al., 2022","N",null,0,null,50.0,"n"],[53.5,440.5,"s","s","Yu et al., 2022","P",null,0,null,50.0,"n"],[44.3,411.6,"s","s","Yu et al., 2022","P",null,0,null,50.0,"n"],[48.3,543.6,"r","s","Yu et al., 2022","P",null,0,null,50.0,"n"],[23.0,248.3,"s","s","Yu et al., 2022","P",null,0,null,50.0,"n"],[52.4,422.3,"r","s","Yu et al., 2022","P",null,0,null,50.0,"n"],[32.0,334.58,"s","p","Bediako & Valentini, 2022","P",null,0,null,50.0,"p"],[43.23,429.56,"o","s","Amran et al., 2022","P",null,0,"astm_type_i",50.0,"p"],[29.18,217.52,"s","s","Amran et al., 2022","P",null,0,null,50.0,"p"],[45.98,217.56,"s","s","Amran et al., 2022","P",null,0,null,50.0,"p"],[36.64,217.59,"s","s","Amran et al., 2022","P",null,0,null,50.0,"p"],[110.02,988.0,"u","s","Abdellatief et al., 2023","P",null,0,null,50.0,"p"],[89.9,623.0,"u","s","Abdellatief et al., 2023","P",null,0,null,50.0,"p"],[108.95,767.0,"u","s","Abdellatief et al., 2023","P",null,0,null,50.0,"p"],[25.0,207.5,"s","s","Shobeiri et al., 2023","P",null,0,null,50.0,"p"],[47.5,382.3,"o","p","Al Ghali et al., 2023","P",null,0,"astm_type_i",50.0,"n"],[30.1,266.59,"s","s","Yahyaee & Elize, 2024","P",null,0,null,50.0,"n"],[36.4,334.72,"s","s","Yahyaee & Elize, 2024","P",null,0,null,50.0,"n"],[31.85,439.26,"o","s","Yahyaee & Elize, 2024","P",null,0,"astm_type_ii",50.0,"n"],[92.36,1318.0,"u","s","Zhang et al., 2024","P",null,0,null,50.0,"p"],[107.14,1120.0,"u","s","Zhang et al., 2024","P",null,0,null,50.0,"p"],[98.29,715.0,"u","s","Zhang et al., 2024","P",null,0,null,50.0,"p"],[50.0,403.38,"o","p","Wu et al., 2024","P",null,0,"nao_declarado",100.0,"d"],[50.0,331.0,"r","p","Dacic et al., 2024","P",null,0,null,50.0,"p"],[27.8,410.01,"o","p","Manan et al., 2024","P",null,0,"astm_c150",50.0,"p"],[67.0,195.0,"l","p","Sun et al., 2025","N",null,0,null,50.0,"n"],[30.0,262.61,"o","p","Lin et al., 2025","P",null,0,"nao_declarado",50.0,"p"],[107.15,443.61,"u","s","Zhang et al., 2025","P",null,0,null,50.0,"p"],[65.0,611.7,"o","p","Jiang et al., 2025","P",null,0,"gb_po",100.0,"c"],[30.0,295.0,"o","s","Meng et al., 2023","P",null,0,"nao_declarado",75.0,"n"],[35.0,453.3,"o","p","Justo-Reinoso et al., 2023","P",null,0,"cem_ii_a",50.0,"d"],[206.9,824.0,"u","p","Kang et al., 2024","P",null,0,null,50.0,"p"],[35.0,383.1,"o","p","Huang et al., 2025","P",313.4,0,"portland_sem_tipo",50.0,"n"],[35.0,378.5,"r","p","Huang et al., 2025","P",295.6,0,null,50.0,"n"],[35.0,375.7,"r","p","Huang et al., 2025","P",279.4,0,null,50.0,"n"],[35.0,373.1,"r","p","Huang et al., 2025","P",263.5,0,null,50.0,"n"],[35.0,368.3,"r","p","Huang et al., 2025","P",245.5,0,null,50.0,"n"],[30.0,291.0,"o","p","Skullestad et al., 2016","P",231.0,0,"nao_declarado",60.0,"d"],[45.0,326.0,"o","p","Skullestad et al., 2016","P",276.0,0,"nao_declarado",60.0,"d"],[36.6,323.0,"o","p","Sabau et al., 2021","P",null,0,"cem_i",50.0,"n"],[36.3,296.0,"s","p","Sabau et al., 2021","P",null,0,null,50.0,"n"],[36.5,306.0,"r","p","Sabau et al., 2021","P",306.0,1,null,50.0,"n"],[29.3,466.77,"o","p","Yaseen et al., 2024","P",null,0,"astm_c150",50.0,"p"],[27.9,423.0,"s","p","Yaseen et al., 2024","P",null,0,null,50.0,"p"],[26.3,380.09,"s","p","Yaseen et al., 2024","P",null,0,null,50.0,"p"],[25.1,336.33,"s","p","Yaseen et al., 2024","P",null,0,null,50.0,"p"],[26.9,445.32,"s","p","Yaseen et al., 2024","P",null,0,null,50.0,"p"],[28.2,423.86,"s","p","Yaseen et al., 2024","P",null,0,null,50.0,"p"],[24.4,401.55,"s","p","Yaseen et al., 2024","P",null,0,null,50.0,"p"],[30.0,254.4,"o","s","Almulhim et al., 2024","P",null,0,"nao_declarado",50.0,"n"],[66.8,121.77,"g","p","Espuelas et al., 2018","N",null,0,null,50.0,"p"],[61.0,132.25,"g","p","Espuelas et al., 2018","N",null,0,null,50.0,"p"],[62.1,143.41,"g","p","Espuelas et al., 2018","N",null,0,null,50.0,"p"],[52.7,86.32,"g","p","Espuelas et al., 2018","N",null,0,null,50.0,"p"],[54.2,97.65,"g","p","Espuelas et al., 2018","N",null,0,null,50.0,"p"],[56.8,109.09,"g","p","Espuelas et al., 2018","N",null,0,null,50.0,"p"],[35.0,350.7,"o","p","Abdulkareem et al., 2019","P",null,0,"cem_i",50.0,"p"],[39.5,449.7,"o","p","Abdulkareem et al., 2019","P",null,0,"cem_i",50.0,"p"],[38.4,185.7,"g","p","Abdulkareem et al., 2019","N",null,0,null,50.0,"p"],[35.97,166.9,"g","p","Abdulkareem et al., 2019","N",null,0,null,50.0,"p"],[39.21,179.7,"g","p","Abdulkareem et al., 2019","N",null,0,null,50.0,"p"],[30.0,232.0,"o","p","Stoiber et al., 2021","P",null,0,"nao_declarado",70.0,"c"],[50.0,335.0,"o","p","Stoiber et al., 2021","P",null,0,"nao_declarado",70.0,"c"],[70.0,431.0,"o","p","Stoiber et al., 2021","P",null,0,"nao_declarado",70.0,"c"],[52.0,190.6,"g","p","Abdulkareem et al., 2021","N",null,0,null,50.0,"p"],[58.0,174.2,"g","p","Abdulkareem et al., 2021","N",null,0,null,50.0,"p"],[58.0,72.4,"g","p","Abdulkareem et al., 2021","N",null,0,null,50.0,"p"],[60.0,72.4,"g","p","Abdulkareem et al., 2021","N",null,0,null,50.0,"p"],[43.5,535.8,"o","p","Batuecas et al., 2021","P",null,0,"cem_i",50.0,"p"],[101.2,109.63,"g","p","Batuecas et al., 2021","N",-406.02,0,null,50.0,"p"],[42.0,138.64,"g","p","Batuecas et al., 2021","N",-253.26,0,null,50.0,"p"],[30.0,138.63,"g","p","Batuecas et al., 2021","N",-253.27,0,null,50.0,"p"],[30.2,469.8,"s","s","Li et al., 2022","P",null,0,null,75.0,"d"],[30.0,370.37,"o","s","Li et al., 2022","P",null,0,"portland_sem_tipo",75.0,"d"],[20.5,446.0,"o","p","Sandanayake et al., 2022","P",null,0,"portland_sem_tipo",50.0,"p"],[35.0,532.5,"c","p","Di Summa et al., 2022","P",null,0,null,50.0,"d"],[30.0,526.0,"c","p","Di Summa et al., 2022","P",null,0,null,50.0,"d"],[35.0,400.0,"s","p","Jones & Li, 2023","P",null,0,null,25.0,"d"],[78.0,979.0,"s","p","Jones & Li, 2023","P",null,0,null,25.0,"d"],[30.0,279.21,"o","s","Negrin et al., 2023","P",null,0,"portland_sem_tipo",215.0,"d"],[35.0,305.96,"o","s","Negrin et al., 2023","P",null,0,"portland_sem_tipo",50.0,"n"],[40.0,307.06,"o","s","Negrin et al., 2023","P",null,0,"portland_sem_tipo",50.0,"n"],[45.0,307.06,"o","s","Negrin et al., 2023","P",null,0,"portland_sem_tipo",50.0,"n"],[30.0,372.2,"c","s","Kuepfer et al., 2024","P",null,0,null,50.0,"n"],[21.0,297.0,"g","p","Huang & Wang, 2024","N",null,0,null,50.0,"n"],[30.0,322.0,"o","p","Driessen & Gronlund, 2024","P",null,0,"portland_sem_tipo",50.0,"p"],[50.46,285.5,"r","p","Manso-Morato et al., 2025","P",null,0,null,50.0,"p"],[167.0,703.15,"u","p","Khan et al., 2024","P",null,0,null,50.0,"p"],[150.0,571.33,"u","p","Khan et al., 2024","P",null,0,null,50.0,"p"],[39.42,397.24,"r","p","Frazao et al., 2022","P",null,0,null,50.0,"p"],[39.42,479.22,"s","p","Frazao et al., 2022","P",null,0,null,50.0,"p"],[40.0,850.0,"c","p","Alali et al., 2024","P",795.0,0,null,50.0,"n"],[40.2,639.0,"s","s","Teng et al., 2025","P",null,0,null,50.0,"p"],[45.8,581.0,"s","s","Teng et al., 2025","P",null,0,null,50.0,"p"],[44.2,522.0,"s","s","Teng et al., 2025","P",null,0,null,50.0,"p"],[34.2,463.0,"s","s","Teng et al., 2025","P",null,0,null,50.0,"p"],[41.5,415.0,"o","p","Fan et al., 2025","P",null,0,"astm_il",50.0,"p"],[21.2,253.0,"g","p","Fan et al., 2025","N",null,0,null,50.0,"p"],[34.7,308.0,"g","p","Fan et al., 2025","N",null,0,null,50.0,"p"],[38.8,353.8,"g","p","Nguyen et al., 2020","N",null,0,null,50.0,"p"],[33.3,284.4,"g","p","Nguyen et al., 2020","N",null,0,null,50.0,"p"],[38.1,288.5,"g","p","Nguyen et al., 2020","N",null,0,null,50.0,"p"],[47.0,903.0,"o","p","Anastasiou et al., 2017","P",null,0,"cem_i",50.0,"p"],[51.8,503.0,"r","p","Anastasiou et al., 2017","P",503.0,1,null,50.0,"p"],[46.2,190.3,"s","p","Kanagaraj et al., 2024","P",null,0,null,50.0,"p"],[38.6,228.0,"s","s","Berndt, 2015","P",null,0,null,20.0,"c"],[52.1,258.0,"s","s","Berndt, 2015","P",null,0,null,20.0,"c"],[45.4,246.0,"s","s","Berndt, 2015","P",null,0,null,20.0,"c"],[43.7,210.0,"r","s","Berndt, 2015","P",null,0,null,20.0,"c"],[40.0,310.0,"o","p","Yazdanbakhsh & Lagouin, 2019","P",null,0,"portland_sem_tipo",50.0,"p"],[40.0,323.0,"r","p","Yazdanbakhsh & Lagouin, 2019","P",280.2,0,null,50.0,"p"],[25.0,308.0,"r","p","Mostert et al., 2021","P",null,0,null,50.0,"n"],[25.0,315.0,"r","p","Mostert et al., 2021","P",null,0,null,50.0,"n"],[104.7,1194.0,"u","s","Du et al., 2022","P",null,0,null,50.0,"p"],[77.1,942.0,"u","s","Du et al., 2022","P",null,0,null,50.0,"p"],[121.5,651.0,"u","s","Du et al., 2022","P",null,0,null,50.0,"p"],[30.0,360.0,"o","p","Jungclaus et al., 2024","P",263.0,0,"astm_type_i",50.0,"p"],[45.0,505.0,"o","p","Jungclaus et al., 2024","P",395.0,0,"astm_type_i",50.0,"p"],[40.0,347.0,"o","p","Alkhawaldeh et al., 2024","P",null,0,"portland_sem_tipo",50.0,"p"],[40.0,169.0,"g","p","Alkhawaldeh et al., 2024","N",null,0,null,50.0,"p"],[40.0,234.0,"g","p","Alkhawaldeh et al., 2024","N",null,0,null,50.0,"p"],[40.0,245.0,"s","p","Alkhawaldeh et al., 2024","P",null,0,null,50.0,"p"],[24.52,168.0,"o","s","Lopez-Sosa et al., 2025","P",null,0,"nao_declarado",50.0,"n"],[20.0,349.37,"c","p","Tushar et al., 2023","P",null,0,null,50.0,"n"],[50.3,502.1,"o","p","Lei et al., 2024","P",null,0,"gb_po",50.0,"p"],[48.5,478.0,"r","p","Lei et al., 2024","P",459.6,0,null,50.0,"p"],[47.2,477.8,"r","p","Lei et al., 2024","P",441.2,0,null,50.0,"p"],[45.3,478.2,"r","p","Lei et al., 2024","P",422.8,0,null,50.0,"p"],[25.0,436.32,"o","p","Omar et al., 2014","P",null,0,"portland_sem_tipo",50.0,"n"],[30.0,502.13,"o","p","Omar et al., 2014","P",null,0,"portland_sem_tipo",50.0,"n"],[40.0,525.89,"o","p","Omar et al., 2014","P",null,0,"portland_sem_tipo",50.0,"n"],[25.0,266.25,"s","p","Elliot et al., 2024","P",251.25,0,null,60.0,"d"],[31.0,251.0,"s","p","Jin et al., 2024","P",null,0,null,50.0,"p"],[25.0,334.0,"o","p","Van Roijen et al., 2025","P",334.0,1,"portland_sem_tipo",50.0,"d"],[40.0,609.0,"o","p","Baykara et al., 2024","P",null,0,"astm_c1157",50.0,"p"],[38.2,543.0,"o","p","Cunningham et al., 2021","P",null,0,"astm_type_ii_v",50.0,"p"],[44.0,367.85,"o","p","Ro et al., 2024","P",null,0,"astm_type_ii_v",50.0,"p"],[37.5,312.88,"s","p","Ro et al., 2024","P",null,0,null,50.0,"p"],[24.18,697.0,"o","p","Cunningham & Miller, 2020","P",null,0,"astm_type_ii_v",50.0,"p"],[30.69,513.0,"s","p","Cunningham & Miller, 2020","P",null,0,null,50.0,"p"],[23.41,470.0,"s","p","Cunningham & Miller, 2020","P",null,0,null,50.0,"p"],[20.56,100.0,"g","p","Cunningham & Miller, 2020","N",null,0,null,50.0,"p"],[51.2,471.62,"o","p","Dehghani et al., 2024","P",null,0,"astm_type_ii",50.0,"n"],[65.7,380.62,"s","p","Dehghani et al., 2024","P",380.07,0,null,50.0,"n"],[40.0,388.0,"o","p","Chen et al., 2023","P",null,0,"nao_declarado",120.0,"d"],[48.28,660.4,"r","p","Ye et al., 2024","P",null,0,null,50.0,"n"],[42.27,669.9,"r","p","Ye et al., 2024","P",null,0,null,50.0,"n"],[131.0,466.83,"s","p","Ye et al., 2024","P",null,0,null,50.0,"n"],[40.0,318.13,"o","p","Ye et al., 2024","P",null,0,"portland_sem_tipo",50.0,"n"],[95.0,1069.0,"s","s","Mostafaei et al., 2025","P",null,1,null,50.0,"p"],[25.0,688.0,"r","s","Mostafaei et al., 2025","P",null,1,null,50.0,"p"],[89.0,993.0,"r","s","Mostafaei et al., 2025","P",null,1,null,50.0,"p"],[106.0,887.0,"r","s","Mostafaei et al., 2025","P",null,1,null,50.0,"p"],[45.43,352.0,"o","p","Kadawo et al., 2021","P",null,0,"cem_ii_a",50.0,"n"],[42.9,349.0,"r","p","Kadawo et al., 2021","P",null,0,null,50.0,"n"],[35.17,348.0,"r","p","Kadawo et al., 2021","P",null,0,null,50.0,"n"],[30.0,289.5,"o","p","Asare et al., 2024","P",null,0,"portland_sem_tipo",100.0,"d"],[40.0,348.8,"o","p","Asare et al., 2024","P",null,0,"portland_sem_tipo",100.0,"d"],[50.0,391.2,"o","p","Asare et al., 2024","P",null,0,"portland_sem_tipo",100.0,"d"],[56.4,520.0,"o","s","Miller et al., 2015","P",null,0,"portland_sem_tipo",50.0,"n"],[25.0,334.1,"s","p","Miller, 2021","P",null,0,null,75.0,"n"],[35.0,237.38,"o","p","Rønning et al., 2024","P",140.38,0,"nao_declarado",100.0,"d"],[35.0,227.79,"r","p","Rønning et al., 2024","P",107.23,0,null,100.0,"d"],[35.0,217.47,"r","p","Rønning et al., 2024","P",48.35,0,null,100.0,"d"],[25.0,196.0,"o","p","Silva et al., 2019","P",null,0,"cp_ii",50.0,"p"],[30.0,220.0,"o","p","Silva et al., 2019","P",null,0,"cp_ii",50.0,"p"],[35.0,248.0,"o","p","Silva et al., 2019","P",null,0,"cp_ii",50.0,"p"],[40.0,295.0,"o","p","Silva et al., 2019","P",null,0,"cp_ii",50.0,"p"],[24.1,120.0,"g","p","Meek & Elchalakani, 2019","N",null,0,null,50.0,"n"],[25.0,260.0,"s","p","Mostert et al., 2020","P",null,0,null,50.0,"n"],[30.0,801.0,"c","p","Larsen et al., 2017","P",null,0,null,100.0,"d"],[150.0,2123.8,"c","p","Larsen et al., 2017","P",null,0,null,200.0,"d"],[25.0,362.29,"o","p","Stepanek et al., 2018","P",null,0,"nao_declarado",75.0,"n"],[52.4,253.0,"o","s","Pavlik et al., 2019","P",null,0,"cem_i",50.0,"p"],[29.4,980.0,"c","p","Tran & Tran, 2020","P",null,0,null,100.0,"d"],[25.0,461.3,"o","p","Morsi et al., 2020","P",461.3,1,"astm_type_i",60.0,"d"],[30.0,401.3,"o","p","Jeong & Park, 2024","P",385.0,0,"nao_declarado",50.0,"d"],[40.0,242.0,"o","p","Amitani & Miller, 2024","P",null,0,"portland_sem_tipo",50.0,"p"],[40.0,391.0,"o","p","Amitani & Miller, 2024","P",null,0,"portland_sem_tipo",50.0,"p"],[20.0,253.44,"o","p","Neimark et al., 2024","P",null,0,"cem_i",75.0,"n"],[32.5,350.7,"o","p","Jiménez et al., 2018","P",null,0,"portland_sem_tipo",50.0,"p"],[31.6,349.9,"r","p","Jiménez et al., 2018","P",null,0,null,50.0,"p"],[30.8,349.0,"r","p","Jiménez et al., 2018","P",null,0,null,50.0,"p"],[29.8,348.2,"r","p","Jiménez et al., 2018","P",null,0,null,50.0,"p"],[29.8,347.4,"r","p","Jiménez et al., 2018","P",null,0,null,50.0,"p"],[23.7,264.7,"o","p","Jiménez et al., 2018","P",null,0,"portland_sem_tipo",50.0,"p"],[23.1,263.9,"r","p","Jiménez et al., 2018","P",null,0,null,50.0,"p"],[22.5,263.0,"r","p","Jiménez et al., 2018","P",null,0,null,50.0,"p"],[21.0,262.2,"r","p","Jiménez et al., 2018","P",null,0,null,50.0,"p"],[104.0,774.0,"r","p","Gursel & Ostertag, 2019","P",null,0,null,50.0,"p"],[35.0,472.0,"c","p","Mirdad et al., 2021","P",null,0,null,50.0,"n"],[50.0,510.94,"o","p","Li & Zhu, 2022","P",null,0,"nao_declarado",50.0,"d"],[50.0,364.0,"g","p","Teh et al., 2018","N",null,0,null,50.0,"p"],[55.0,178.63,"s","p","Lee et al., 2019","P",168.3,0,null,50.0,"d"],[52.0,220.29,"o","p","Masi et al., 2023","P",null,0,"cem_iii",50.0,"p"],[34.0,216.3,"r","p","Masi et al., 2023","P",209.43,0,null,50.0,"p"],[51.6,160.86,"g","s","Jiang et al., 2024","N",null,0,null,50.0,"p"],[50.7,134.08,"g","s","Jiang et al., 2024","N",null,0,null,50.0,"p"],[30.8,241.0,"o","p","Buffenbarger et al., 2023","P",null,0,"nao_declarado",50.0,"n"],[31.8,248.0,"o","p","Buffenbarger et al., 2023","P",null,0,"nao_declarado",50.0,"n"],[32.9,258.0,"o","p","Buffenbarger et al., 2023","P",null,0,"nao_declarado",50.0,"n"],[34.5,271.0,"o","p","Buffenbarger et al., 2023","P",null,0,"nao_declarado",50.0,"n"],[36.2,283.0,"o","p","Buffenbarger et al., 2023","P",null,0,"nao_declarado",50.0,"n"],[39.4,308.0,"o","p","Buffenbarger et al., 2023","P",null,0,"nao_declarado",50.0,"n"],[44.2,346.0,"o","p","Buffenbarger et al., 2023","P",null,0,"nao_declarado",50.0,"n"],[44.4,263.78,"r","s","Zhang et al., 2022","P",null,0,null,50.0,"p"],[30.0,535.0,"s","p","Passuello et al., 2019","P",null,0,null,50.0,"p"],[40.0,418.78,"o","p","Gomes et al., 2019","P",null,0,"cp_ii_e",50.0,"n"],[40.0,239.82,"g","p","Gomes et al., 2019","N",null,0,null,50.0,"n"],[27.82,304.9,"o","p","De Azevedo Sampaio et al., 2022","P",null,0,"cp_v_ari",50.0,"d"],[28.73,324.0,"r","p","De Azevedo Sampaio et al., 2022","P",null,0,null,50.0,"d"],[25.0,224.6,"o","p","Angelin et al., 2023","P",null,0,"cp_iii",50.0,"d"],[32.4,416.13,"o","p","Souza et al., 2024","P",null,0,"cp_v_ari",50.0,"p"],[30.0,347.4,"o","p","Bacelar et al., 2022","P",null,0,"portland_sem_tipo",50.0,"n"],[40.0,388.4,"o","p","Bacelar et al., 2022","P",null,0,"portland_sem_tipo",50.0,"n"],[50.0,424.0,"o","p","Bacelar et al., 2022","P",null,0,"portland_sem_tipo",50.0,"n"],[69.5,146.0,"g","p","Arce et al., 2023","N",null,0,null,50.0,"p"],[40.0,370.0,"s","s","Basavaraj et al., 2023","P",null,0,null,50.0,"p"],[70.0,569.0,"o","p","Sinoh et al., 2021","P",null,0,"portland_sem_tipo",50.0,"p"],[70.0,536.0,"s","p","Sinoh et al., 2021","P",null,0,null,50.0,"p"],[45.0,436.0,"o","p","Sinoh et al., 2021","P",null,0,"portland_sem_tipo",50.0,"p"],[45.0,432.0,"r","p","Sinoh et al., 2021","P",null,0,null,50.0,"p"],[45.0,434.0,"r","p","Sinoh et al., 2021","P",null,0,null,50.0,"p"],[25.0,159.46,"o","s","Mercader Moyano et al., 2019","P",null,0,"nao_declarado",50.0,"n"],[21.0,288.2,"o","p","Restrepo-Ramirez et al., 2024","P",null,0,"portland_sem_tipo",50.0,"p"],[21.0,243.7,"o","p","Restrepo-Ramirez et al., 2024","P",null,0,"portland_sem_tipo",50.0,"p"],[70.2,776.5,"o","s","Nasr et al., 2023","P",null,0,"cem_ii_a",50.0,"p"],[71.7,637.4,"s","s","Nasr et al., 2023","P",null,0,null,50.0,"p"],[41.5,414.0,"o","p","Li et al., 2020","P",null,0,"cem_i",100.0,"d"],[47.7,435.0,"o","p","Li et al., 2020","P",null,0,"cem_i",100.0,"d"],[176.7,761.0,"u","p","Glanz et al., 2023","P",null,0,null,50.0,"p"],[194.2,545.6,"g","p","Glanz et al., 2023","N",null,0,null,50.0,"p"],[211.8,459.6,"g","p","Glanz et al., 2023","N",null,0,null,50.0,"p"],[20.0,244.75,"s","p","Ranganath et al., 2024","P",null,0,null,61.0,"d"],[24.0,358.0,"o","p","Roh et al., 2020","P",null,0,"portland_sem_tipo",50.0,"p"],[37.48,475.0,"c","p","Guignone et al., 2022","P",null,0,null,100.0,"d"],[36.56,414.0,"c","p","Guignone et al., 2022","P",null,0,null,100.0,"d"],[20.7,334.1,"r","p","Bertoldo et al., 2024","P",320.0,0,null,50.0,"p"],[25.0,285.02,"o","p","Gao et al., 2024","P",78.52,0,"nao_declarado",50.0,"d"],[30.0,295.0,"o","p","Gao et al., 2024","P",88.5,0,"portland_sem_tipo",50.0,"d"],[40.0,321.4,"o","p","Gao et al., 2024","P",114.9,0,"portland_sem_tipo",50.0,"d"],[50.0,385.0,"o","p","Gao et al., 2024","P",178.5,0,"portland_sem_tipo",50.0,"d"],[60.0,416.76,"o","p","Gao et al., 2024","P",210.26,0,"portland_sem_tipo",50.0,"d"],[25.0,361.0,"o","s","Thamboo et al., 2021","P",null,0,"nao_declarado",50.0,"n"],[21.0,237.22,"o","p","Petroche & Ramirez, 2022","P",null,0,"astm_c1157",50.0,"p"],[24.0,256.08,"o","p","Petroche & Ramirez, 2022","P",null,0,"astm_c1157",50.0,"p"],[28.0,267.54,"o","p","Petroche & Ramirez, 2022","P",null,0,"astm_c1157",50.0,"p"],[30.0,290.85,"o","p","Petroche & Ramirez, 2022","P",null,0,"astm_c1157",50.0,"p"],[35.0,310.31,"o","p","Petroche & Ramirez, 2022","P",null,0,"astm_c1157",50.0,"p"],[40.0,355.38,"o","p","Petroche & Ramirez, 2022","P",null,0,"astm_c1157",50.0,"p"],[45.0,379.38,"o","p","Petroche & Ramirez, 2022","P",null,0,"astm_c1157",50.0,"p"],[50.0,382.03,"o","p","Petroche & Ramirez, 2022","P",null,0,"astm_c1157",50.0,"p"],[60.0,419.55,"o","p","Petroche & Ramirez, 2022","P",null,0,"astm_c1157",50.0,"p"],[80.0,442.14,"o","p","Petroche & Ramirez, 2022","P",null,0,"astm_c1157",50.0,"p"],[30.0,212.26,"o","p","Hegeir et al., 2022","P",null,0,"nao_declarado",50.0,"d"],[20.0,305.0,"o","p","Pushkar et al., 2022","P",null,0,"nao_declarado",60.0,"d"],[34.47,648.4,"c","p","Tushar et al., 2022","P",null,0,null,60.0,"d"],[20.68,627.6,"c","p","Tushar et al., 2022","P",null,0,null,60.0,"d"],[34.47,668.0,"c","p","Tushar et al., 2022","P",null,0,null,60.0,"d"],[20.7,293.75,"s","p","De Pedro et al., 2023","P",null,0,null,50.0,"n"],[20.0,267.19,"o","p","Mostafaei et al., 2023","P",null,0,"portland_sem_tipo",50.0,"n"],[30.0,332.57,"o","p","Mostafaei et al., 2023","P",null,0,"portland_sem_tipo",50.0,"n"],[40.0,417.82,"o","p","Mostafaei et al., 2023","P",null,0,"portland_sem_tipo",50.0,"n"],[40.0,361.8,"o","p","Huang & Wang, 2023","P",null,0,"nao_declarado",50.0,"d"],[38.27,416.0,"o","p","Almulhim & Al Masmoum, 2024","P",null,0,"portland_sem_tipo",50.0,"n"],[48.82,471.0,"o","p","Almulhim & Al Masmoum, 2024","P",null,0,"portland_sem_tipo",50.0,"n"],[59.82,518.0,"o","p","Almulhim & Al Masmoum, 2024","P",null,0,"portland_sem_tipo",50.0,"n"],[70.82,554.0,"o","p","Almulhim & Al Masmoum, 2024","P",null,0,"portland_sem_tipo",50.0,"n"],[81.82,592.0,"o","p","Almulhim & Al Masmoum, 2024","P",null,0,"portland_sem_tipo",50.0,"n"],[20.0,299.71,"o","p","Tran et al., 2025","P",null,0,"portland_sem_tipo",50.0,"p"],[20.0,268.95,"o","p","Tran et al., 2025","P",183.19,0,"portland_sem_tipo",50.0,"p"],[35.0,301.8,"o","p","Tran et al., 2025","P",null,0,"portland_sem_tipo",50.0,"p"],[35.0,270.82,"o","p","Tran et al., 2025","P",184.43,0,"portland_sem_tipo",50.0,"p"],[40.0,302.47,"o","p","Tran et al., 2025","P",null,0,"portland_sem_tipo",50.0,"p"],[40.0,271.42,"o","p","Tran et al., 2025","P",184.83,0,"portland_sem_tipo",50.0,"p"],[50.0,303.1,"o","p","Tran et al., 2025","P",null,0,"portland_sem_tipo",50.0,"p"],[50.0,271.98,"o","p","Tran et al., 2025","P",185.2,0,"portland_sem_tipo",50.0,"p"],[65.0,303.45,"o","p","Tran et al., 2025","P",null,0,"portland_sem_tipo",50.0,"p"],[65.0,272.3,"o","p","Tran et al., 2025","P",185.41,0,"portland_sem_tipo",50.0,"p"],[80.0,304.27,"o","p","Tran et al., 2025","P",null,0,"portland_sem_tipo",50.0,"p"],[80.0,273.03,"o","p","Tran et al., 2025","P",185.9,0,"portland_sem_tipo",50.0,"p"],[100.0,305.87,"o","p","Tran et al., 2025","P",null,0,"portland_sem_tipo",50.0,"p"],[100.0,274.46,"o","p","Tran et al., 2025","P",186.85,0,"portland_sem_tipo",50.0,"p"],[34.47,523.9,"c","p","Zahabi et al., 2025","P",null,0,null,60.0,"d"],[23.16,243.5,"g","p","Rojas-Duque et al., 2020","N",null,0,null,50.0,"n"],[21.0,377.8,"o","p","Rojas-Duque et al., 2020","P",null,0,"astm_c1157",50.0,"n"],[28.75,239.0,"o","p","Paula Junior et al., 2021","P",null,0,"cp_iii",50.0,"n"],[30.0,321.3,"o","s","Xu et al., 2021","P",null,0,"nao_declarado",50.0,"n"],[32.0,412.0,"o","p","Teodosio et al., 2021","P",371.44,0,"nao_declarado",50.0,"d"],[45.0,498.5,"o","p","Nasr et al., 2023","P",null,0,"portland_sem_tipo",50.0,"p"],[42.0,444.68,"s","p","Nasr et al., 2023","P",null,0,null,50.0,"p"],[38.0,390.87,"s","p","Nasr et al., 2023","P",null,0,null,50.0,"p"],[35.0,337.05,"s","p","Nasr et al., 2023","P",null,0,null,50.0,"p"],[27.0,283.23,"s","p","Nasr et al., 2023","P",null,0,null,50.0,"p"],[20.0,185.0,"o","p","Asdrubali et al., 2025","P",null,0,"nao_declarado",50.0,"n"],[25.0,205.9,"o","p","Asdrubali et al., 2025","P",null,0,"nao_declarado",50.0,"n"],[30.0,204.5,"o","p","Asdrubali et al., 2025","P",null,0,"nao_declarado",50.0,"n"],[37.0,237.0,"o","p","Asdrubali et al., 2025","P",null,0,"nao_declarado",50.0,"n"],[40.0,319.6,"o","p","Asdrubali et al., 2025","P",null,0,"nao_declarado",50.0,"n"],[45.0,326.1,"o","p","Asdrubali et al., 2025","P",null,0,"nao_declarado",50.0,"n"],[50.0,356.4,"o","p","Asdrubali et al., 2025","P",null,0,"nao_declarado",50.0,"n"],[55.0,385.4,"o","p","Asdrubali et al., 2025","P",null,0,"nao_declarado",50.0,"n"],[60.0,265.6,"o","p","Asdrubali et al., 2025","P",null,0,"nao_declarado",50.0,"n"],[75.0,292.6,"o","p","Asdrubali et al., 2025","P",null,0,"nao_declarado",50.0,"n"],[50.0,705.0,"s","p","Zhou et al., 2020","P",null,0,null,100.0,"d"],[40.0,608.0,"s","p","Zhou et al., 2020","P",null,0,null,100.0,"d"],[30.0,565.0,"s","p","Zhou et al., 2020","P",null,0,null,100.0,"d"],[20.0,306.19,"o","s","Hu et al., 2022","P",null,0,"nao_declarado",75.0,"n"],[25.0,336.68,"o","s","Hu et al., 2022","P",null,0,"nao_declarado",75.0,"n"],[30.0,371.65,"o","s","Hu et al., 2022","P",null,0,"nao_declarado",75.0,"n"],[35.0,389.57,"o","s","Hu et al., 2022","P",null,0,"nao_declarado",75.0,"n"],[40.0,419.6,"o","s","Hu et al., 2022","P",null,0,"nao_declarado",75.0,"n"],[50.0,502.82,"o","s","Hu et al., 2022","P",null,0,"nao_declarado",75.0,"n"],[60.0,549.34,"o","s","Hu et al., 2022","P",null,0,"nao_declarado",75.0,"n"],[30.0,157.65,"o","p","Tres Junior et al., 2023","P",null,0,"nao_declarado",75.0,"n"],[30.0,348.76,"o","p","Tres Junior et al., 2023","P",null,0,"nao_declarado",75.0,"n"],[45.0,194.7,"o","p","Tres Junior et al., 2023","P",null,0,"nao_declarado",75.0,"n"],[45.0,381.72,"o","p","Tres Junior et al., 2023","P",null,0,"nao_declarado",75.0,"n"],[50.0,225.78,"o","p","Tres Junior et al., 2023","P",null,0,"nao_declarado",75.0,"n"],[50.0,508.63,"o","p","Tres Junior et al., 2023","P",null,0,"nao_declarado",75.0,"n"],[22.2,659.0,"o","p","Ellingboe et al., 2019","P",578.8,0,"astm_type_i",10.75,"d"],[80.0,172.37,"g","s","Esparham et al., 2023","N",null,0,null,50.0,"p"],[80.0,742.88,"o","s","Esparham et al., 2023","P",null,0,"portland_sem_tipo",50.0,"p"],[28.0,150.0,"s","s","Pineda et al., 2025","P",null,0,null,50.0,"p"],[41.4,508.0,"o","s","Sahmenko et al., 2024","P",null,0,"cem_i",50.0,"p"],[43.4,380.0,"l","s","Sahmenko et al., 2024","N",null,0,null,50.0,"p"],[38.2,333.0,"l","s","Sahmenko et al., 2024","N",null,0,null,50.0,"p"],[38.6,318.0,"l","s","Sahmenko et al., 2024","N",null,0,null,50.0,"p"],[37.0,296.0,"l","s","Sahmenko et al., 2024","N",null,0,null,50.0,"p"],[83.77,343.98,"s","s","Huang et al., 2024","P",null,0,null,50.0,"p"],[73.64,317.1,"s","s","Huang et al., 2024","P",null,0,null,50.0,"p"],[64.34,295.4,"s","s","Huang et al., 2024","P",null,0,null,50.0,"p"],[54.83,250.42,"s","s","Huang et al., 2024","P",null,0,null,50.0,"p"],[45.0,215.16,"s","s","Huang et al., 2024","P",null,0,null,50.0,"p"],[150.0,1614.0,"u","p","Sameer et al., 2019","P",null,0,null,90.0,"d"],[150.0,1702.0,"u","p","Sameer et al., 2019","P",null,0,null,90.0,"d"],[35.0,352.0,"s","p","Sameer et al., 2019","P",null,0,null,90.0,"d"],[50.0,422.0,"s","p","Sameer et al., 2019","P",null,0,null,90.0,"d"],[38.01,513.0,"o","p","Vitale et al., 2021","P",null,0,"portland_sem_tipo",50.0,"p"],[27.76,450.5,"r","p","Vitale et al., 2021","P",null,0,null,50.0,"p"],[78.18,39.55,"g","p","Faridmehr et al., 2021","N",null,0,null,50.0,"p"],[65.89,36.68,"g","p","Faridmehr et al., 2021","N",null,0,null,50.0,"p"],[80.51,47.05,"g","p","Faridmehr et al., 2021","N",null,0,null,50.0,"p"],[81.7,44.18,"g","p","Faridmehr et al., 2021","N",null,0,null,50.0,"p"],[52.6,41.3,"g","p","Faridmehr et al., 2021","N",null,0,null,50.0,"p"],[80.46,54.55,"g","p","Faridmehr et al., 2021","N",null,0,null,50.0,"p"],[76.9,51.68,"g","p","Faridmehr et al., 2021","N",null,0,null,50.0,"p"],[70.4,48.8,"g","p","Faridmehr et al., 2021","N",null,0,null,50.0,"p"],[46.24,45.93,"g","p","Faridmehr et al., 2021","N",null,0,null,50.0,"p"],[34.53,71.93,"g","p","Faridmehr et al., 2021","N",null,0,null,50.0,"p"],[23.04,64.43,"g","p","Faridmehr et al., 2021","N",null,0,null,50.0,"p"],[45.96,74.8,"g","p","Faridmehr et al., 2021","N",null,0,null,50.0,"p"],[37.8,67.3,"g","p","Faridmehr et al., 2021","N",null,0,null,50.0,"p"],[28.8,59.8,"g","p","Faridmehr et al., 2021","N",null,0,null,50.0,"p"],[55.64,77.68,"g","p","Faridmehr et al., 2021","N",null,0,null,50.0,"p"],[47.1,70.18,"g","p","Faridmehr et al., 2021","N",null,0,null,50.0,"p"],[40.6,62.68,"g","p","Faridmehr et al., 2021","N",null,0,null,50.0,"p"],[36.8,55.18,"g","p","Faridmehr et al., 2021","N",null,0,null,50.0,"p"],[85.09,69.55,"g","p","Faridmehr et al., 2021","N",null,0,null,50.0,"p"],[97.75,74.18,"g","p","Faridmehr et al., 2021","N",null,0,null,50.0,"p"],[86.4,78.8,"g","p","Faridmehr et al., 2021","N",null,0,null,50.0,"p"],[70.53,83.43,"g","p","Faridmehr et al., 2021","N",null,0,null,50.0,"p"],[80.68,62.05,"g","p","Faridmehr et al., 2021","N",null,0,null,50.0,"p"],[72.44,66.68,"g","p","Faridmehr et al., 2021","N",null,0,null,50.0,"p"],[71.93,71.3,"g","p","Faridmehr et al., 2021","N",null,0,null,50.0,"p"],[70.84,75.93,"g","p","Faridmehr et al., 2021","N",null,0,null,50.0,"p"],[70.22,80.55,"g","p","Faridmehr et al., 2021","N",null,0,null,50.0,"p"],[80.43,59.18,"g","p","Faridmehr et al., 2021","N",null,0,null,50.0,"p"],[67.22,63.8,"g","p","Faridmehr et al., 2021","N",null,0,null,50.0,"p"],[65.14,68.43,"g","p","Faridmehr et al., 2021","N",null,0,null,50.0,"p"],[56.34,73.05,"g","p","Faridmehr et al., 2021","N",null,0,null,50.0,"p"],[34.02,58.66,"g","p","Faridmehr et al., 2021","N",null,0,null,50.0,"p"],[22.4,51.16,"g","p","Faridmehr et al., 2021","N",null,0,null,50.0,"p"],[68.44,63.43,"g","p","Faridmehr et al., 2021","N",null,0,null,50.0,"p"],[52.08,55.93,"g","p","Faridmehr et al., 2021","N",null,0,null,50.0,"p"],[46.76,48.43,"g","p","Faridmehr et al., 2021","N",null,0,null,50.0,"p"],[74.12,68.2,"g","p","Faridmehr et al., 2021","N",null,0,null,50.0,"p"],[66.19,60.7,"g","p","Faridmehr et al., 2021","N",null,0,null,50.0,"p"],[60.17,53.2,"g","p","Faridmehr et al., 2021","N",null,0,null,50.0,"p"],[56.47,45.7,"g","p","Faridmehr et al., 2021","N",null,0,null,50.0,"p"],[46.1,168.66,"o","p","Koci et al., 2021","P",null,0,"cem_i",50.0,"n"],[56.8,168.57,"r","p","Koci et al., 2021","P",null,0,null,50.0,"n"],[54.5,165.68,"r","p","Koci et al., 2021","P",null,0,null,50.0,"n"],[39.2,260.05,"g","p","Shi et al., 2021","N",null,0,null,50.0,"p"],[52.6,271.75,"g","p","Shi et al., 2021","N",null,0,null,50.0,"p"],[58.0,280.2,"g","p","Shi et al., 2021","N",null,0,null,50.0,"p"],[59.1,289.27,"g","p","Shi et al., 2021","N",null,0,null,50.0,"p"],[43.6,283.95,"g","p","Shi et al., 2021","N",null,0,null,50.0,"p"],[64.2,280.65,"g","p","Shi et al., 2021","N",null,0,null,50.0,"p"],[48.6,304.83,"g","p","Shi et al., 2021","N",null,0,null,50.0,"p"],[71.0,300.63,"g","p","Shi et al., 2021","N",null,0,null,50.0,"p"],[37.2,311.71,"g","p","Shi et al., 2021","N",null,0,null,50.0,"p"],[40.8,324.78,"g","p","Shi et al., 2021","N",null,0,null,50.0,"p"],[73.5,305.19,"g","p","Shi et al., 2021","N",null,0,null,50.0,"p"],[76.2,317.88,"g","p","Shi et al., 2021","N",null,0,null,50.0,"p"],[24.2,341.31,"g","p","Shi et al., 2021","N",null,0,null,50.0,"p"],[38.7,335.34,"g","p","Shi et al., 2021","N",null,0,null,50.0,"p"],[59.2,332.18,"g","p","Shi et al., 2021","N",null,0,null,50.0,"p"],[63.2,329.83,"g","p","Shi et al., 2021","N",null,0,null,50.0,"p"],[70.0,1390.0,"c","p","Mostert et al., 2022","P",null,0,null,80.0,"d"],[35.0,611.0,"c","p","Mostert et al., 2022","P",null,0,null,80.0,"d"],[56.68,396.0,"o","p","Garcia-Troncoso et al., 2023","P",null,0,"astm_c1157",50.0,"p"],[53.48,346.0,"r","p","Garcia-Troncoso et al., 2023","P",346.0,1,null,50.0,"p"],[54.72,334.0,"r","p","Garcia-Troncoso et al., 2023","P",334.0,1,null,50.0,"p"],[54.16,421.0,"r","p","Garcia-Troncoso et al., 2023","P",244.0,0,null,50.0,"p"],[33.2,331.0,"c","p","Pavlu et al., 2023","P",null,0,null,50.0,"n"],[30.0,303.0,"c","p","Pavlu et al., 2023","P",null,0,null,50.0,"n"],[34.4,226.0,"c","p","Pavlu et al., 2023","P",226.0,1,null,50.0,"n"],[44.9,366.0,"c","p","Pavlu et al., 2023","P",null,0,null,50.0,"n"],[38.0,338.0,"c","p","Pavlu et al., 2023","P",null,0,null,50.0,"n"],[42.9,265.0,"c","p","Pavlu et al., 2023","P",265.0,1,null,50.0,"n"],[30.61,400.0,"o","p","Anh et al., 2023","P",null,0,"cem_ii_a",50.0,"p"],[32.72,362.0,"s","p","Anh et al., 2023","P",null,0,null,50.0,"p"],[30.33,362.0,"s","p","Anh et al., 2023","P",null,0,null,50.0,"p"],[43.6,337.1,"o","s","Boukhelf et al., 2023","P",null,0,"cem_i",50.0,"p"],[25.7,71.0,"o","s","Boukhelf et al., 2023","P",null,0,"cem_iii",50.0,"p"],[27.4,168.3,"s","s","Boukhelf et al., 2023","P",null,0,null,50.0,"p"],[35.51,239.5,"o","p","Los Santos-Ortega et al., 2023","P",null,0,"cem_ii_a",50.0,"p"],[33.85,252.2,"o","p","Los Santos-Ortega et al., 2023","P",null,0,"cem_ii_a",50.0,"p"],[28.26,240.0,"r","p","Los Santos-Ortega et al., 2023","P",225.0,0,null,50.0,"p"],[59.4,235.5,"g","p","Ji et al., 2024","N",null,0,null,50.0,"p"],[39.54,300.41,"o","p","Los Santos-Ortega et al., 2024","P",null,0,"nao_declarado",50.0,"p"],[31.21,296.99,"r","p","Los Santos-Ortega et al., 2024","P",null,0,null,50.0,"p"],[82.07,487.3,"s","p","Skibicki et al., 2024","P",null,0,null,50.0,"p"],[74.06,393.8,"s","p","Skibicki et al., 2024","P",null,0,null,50.0,"p"],[41.61,253.6,"s","p","Skibicki et al., 2024","P",null,0,null,50.0,"p"],[57.92,1303.7,"s","p","Lv et al., 2024","P",null,0,null,50.0,"p"],[51.48,475.78,"o","p","Agrela et al., 2024","P",null,0,"cem_ii",50.0,"n"],[49.74,358.91,"s","p","Agrela et al., 2024","P",null,0,null,50.0,"n"],[43.85,360.21,"s","p","Agrela et al., 2024","P",null,0,null,50.0,"n"],[55.7,258.89,"o","p","Agrela et al., 2024","P",null,0,"cem_ii",50.0,"n"],[49.1,229.43,"s","p","Agrela et al., 2024","P",null,0,null,50.0,"n"],[43.0,233.71,"s","p","Agrela et al., 2024","P",null,0,null,50.0,"n"],[74.0,64.0,"g","p","Lemesre et al., 2024","N",null,0,null,50.0,"p"],[40.38,432.4,"o","p","Yao et al., 2024","P",429.6,0,"gb_po",50.0,"d"],[38.46,400.4,"s","p","Yao et al., 2024","P",396.2,0,null,50.0,"d"],[39.9,368.5,"s","p","Yao et al., 2024","P",363.2,0,null,50.0,"d"],[37.44,397.2,"r","p","Yao et al., 2024","P",390.7,0,null,50.0,"d"],[62.3,608.08,"g","p","Luo et al., 2023","N",null,0,null,50.0,"p"],[57.0,554.6,"g","p","Luo et al., 2023","N",null,0,null,50.0,"p"],[28.9,1191.41,"g","p","Luo et al., 2023","N",null,0,null,50.0,"p"],[53.6,742.69,"s","p","Sambucci et al., 2023","P",null,0,null,50.0,"p"],[45.57,420.9,"o","p","Kim et al., 2018","P",null,0,"astm_type_i",50.0,"p"],[39.19,387.3,"s","p","Kim et al., 2018","P",null,0,null,50.0,"p"],[39.45,383.8,"s","p","Kim et al., 2018","P",null,0,null,50.0,"p"],[40.1,383.1,"s","p","Kim et al., 2018","P",null,0,null,50.0,"p"],[37.6,353.7,"s","p","Kim et al., 2018","P",null,0,null,50.0,"p"],[37.08,346.7,"s","p","Kim et al., 2018","P",null,0,null,50.0,"p"],[38.16,345.4,"s","p","Kim et al., 2018","P",null,0,null,50.0,"p"],[35.98,320.2,"s","p","Kim et al., 2018","P",null,0,null,50.0,"p"],[37.0,309.7,"s","p","Kim et al., 2018","P",null,0,null,50.0,"p"],[35.83,307.7,"s","p","Kim et al., 2018","P",null,0,null,50.0,"p"],[76.18,289.69,"s","s","Cen et al., 2019","P",null,0,null,50.0,"p"],[42.31,261.38,"s","s","Cen et al., 2019","P",null,0,null,50.0,"p"],[43.66,287.44,"s","s","Cen et al., 2019","P",null,0,null,50.0,"p"],[47.8,168.62,"s","s","Cen et al., 2019","P",null,0,null,50.0,"p"],[52.92,185.5,"s","s","Cen et al., 2019","P",null,0,null,50.0,"p"],[34.42,137.49,"s","s","Cen et al., 2019","P",null,0,null,50.0,"p"],[73.29,273.84,"s","s","Cen et al., 2019","P",null,0,null,50.0,"p"],[48.04,213.57,"s","s","Cen et al., 2019","P",null,0,null,50.0,"p"],[32.38,168.67,"s","s","Cen et al., 2019","P",null,0,null,50.0,"p"],[62.11,219.71,"s","s","Cen et al., 2019","P",null,0,null,50.0,"p"],[46.41,184.14,"s","s","Cen et al., 2019","P",null,0,null,50.0,"p"],[33.46,136.12,"s","s","Cen et al., 2019","P",null,0,null,50.0,"p"],[70.21,413.66,"s","s","Cen et al., 2019","P",null,0,null,50.0,"p"],[59.79,254.91,"s","s","Cen et al., 2019","P",null,0,null,50.0,"p"],[55.11,206.89,"s","s","Cen et al., 2019","P",null,0,null,50.0,"p"],[77.11,394.23,"s","s","Cen et al., 2019","P",null,0,null,50.0,"p"],[59.32,277.09,"s","s","Cen et al., 2019","P",null,0,null,50.0,"p"],[51.88,229.08,"s","s","Cen et al., 2019","P",null,0,null,50.0,"p"],[76.65,292.48,"s","s","Cen et al., 2019","P",null,0,null,50.0,"p"],[59.61,240.03,"s","s","Cen et al., 2019","P",null,0,null,50.0,"p"],[49.35,191.95,"s","s","Cen et al., 2019","P",null,0,null,50.0,"p"],[80.51,316.68,"s","s","Cen et al., 2019","P",null,0,null,50.0,"p"],[38.93,129.31,"s","s","Cen et al., 2019","P",null,0,null,50.0,"p"],[29.6,123.53,"s","s","Cen et al., 2019","P",null,0,null,50.0,"p"],[78.03,375.77,"s","s","Cen et al., 2019","P",null,0,null,50.0,"p"],[60.53,297.07,"s","s","Cen et al., 2019","P",null,0,null,50.0,"p"],[48.67,249.01,"s","s","Cen et al., 2019","P",null,0,null,50.0,"p"],[65.17,181.5,"s","s","Cen et al., 2019","P",null,0,null,50.0,"p"],[33.57,130.65,"s","s","Cen et al., 2019","P",null,0,null,50.0,"p"],[32.98,193.77,"s","s","Cen et al., 2019","P",null,0,null,50.0,"p"],[74.53,346.99,"s","s","Cen et al., 2019","P",null,0,null,50.0,"p"],[35.78,142.92,"s","s","Cen et al., 2019","P",null,0,null,50.0,"p"],[27.67,156.84,"s","s","Cen et al., 2019","P",null,0,null,50.0,"p"],[72.94,288.54,"s","s","Cen et al., 2019","P",null,0,null,50.0,"p"],[49.59,194.48,"s","s","Cen et al., 2019","P",null,0,null,50.0,"p"],[34.38,146.43,"s","s","Cen et al., 2019","P",null,0,null,50.0,"p"],[65.23,253.1,"s","s","Cen et al., 2019","P",null,0,null,50.0,"p"],[47.87,263.4,"s","s","Cen et al., 2019","P",null,0,null,50.0,"p"],[40.32,215.33,"s","s","Cen et al., 2019","P",null,0,null,50.0,"p"],[53.52,202.2,"s","s","Cen et al., 2019","P",null,0,null,50.0,"p"],[58.71,210.77,"s","s","Cen et al., 2019","P",null,0,null,50.0,"p"],[39.09,162.71,"s","s","Cen et al., 2019","P",null,0,null,50.0,"p"],[68.28,283.75,"s","s","Cen et al., 2019","P",null,0,null,50.0,"p"],[36.87,275.29,"s","s","Cen et al., 2019","P",null,0,null,50.0,"p"],[36.16,227.28,"s","s","Cen et al., 2019","P",null,0,null,50.0,"p"],[89.58,273.78,"s","s","Cen et al., 2019","P",null,0,null,50.0,"p"],[63.82,239.75,"s","s","Cen et al., 2019","P",null,0,null,50.0,"p"],[43.24,186.09,"s","s","Cen et al., 2019","P",null,0,null,50.0,"p"],[76.11,384.25,"s","s","Cen et al., 2019","P",null,0,null,50.0,"p"],[44.84,223.12,"s","s","Cen et al., 2019","P",null,0,null,50.0,"p"],[23.32,93.77,"s","s","Cen et al., 2019","P",null,0,null,50.0,"p"],[32.21,276.3,"s","s","Cen et al., 2019","P",null,0,null,50.0,"p"],[24.0,429.0,"o","s","Na & Paik, 2019","P",null,0,"nao_declarado",40.0,"c"],[25.0,224.34,"o","s","Yepes et al., 2020","P",null,0,"portland_sem_tipo",75.0,"n"],[30.0,224.94,"o","s","Yepes et al., 2020","P",null,0,"portland_sem_tipo",75.0,"n"],[35.0,265.28,"o","s","Yepes et al., 2020","P",null,0,"portland_sem_tipo",75.0,"n"],[40.0,265.28,"o","s","Yepes et al., 2020","P",null,0,"portland_sem_tipo",75.0,"n"],[45.0,265.91,"o","s","Yepes et al., 2020","P",null,0,"portland_sem_tipo",75.0,"n"],[50.0,265.95,"o","s","Yepes et al., 2020","P",null,0,"portland_sem_tipo",75.0,"n"],[28.0,357.3,"o","s","Almulhim et al., 2020","P",null,0,"cem_i",50.0,"c"],[35.0,430.8,"c","p","Cejuela et al., 2020","P",null,0,null,100.0,"d"],[35.0,407.7,"c","p","Cejuela et al., 2020","P",null,0,null,100.0,"d"],[35.0,110.0,"c","p","Cejuela et al., 2020","P",null,0,null,100.0,"d"],[30.0,376.0,"o","s","Kayabekir et al., 2020","P",null,0,"nao_declarado",75.0,"n"],[30.0,143.48,"o","s","Kayabekir et al., 2020","P",null,0,"nao_declarado",75.0,"n"],[40.0,373.0,"o","p","Palumbo et al., 2020","P",null,0,"nao_declarado",50.0,"n"],[30.0,220.0,"o","p","Palumbo et al., 2020","P",null,0,"nao_declarado",50.0,"n"],[35.0,244.0,"o","p","Palumbo et al., 2020","P",null,0,"nao_declarado",50.0,"n"],[30.0,219.0,"o","p","Palumbo et al., 2020","P",null,0,"nao_declarado",50.0,"n"],[20.0,301.0,"o","p","Palumbo et al., 2020","P",null,0,"nao_declarado",50.0,"n"],[25.0,310.0,"o","p","Palumbo et al., 2020","P",null,0,"nao_declarado",50.0,"n"],[30.0,341.0,"o","p","Palumbo et al., 2020","P",null,0,"nao_declarado",50.0,"n"],[35.0,385.0,"o","p","Palumbo et al., 2020","P",null,0,"nao_declarado",50.0,"n"],[40.0,410.0,"o","p","Palumbo et al., 2020","P",null,0,"nao_declarado",50.0,"n"],[32.0,371.0,"o","p","Palumbo et al., 2020","P",null,0,"cem_i",50.0,"n"],[28.0,213.0,"s","p","Palumbo et al., 2020","P",null,0,null,50.0,"n"],[25.0,197.0,"o","p","Palumbo et al., 2020","P",null,0,"nao_declarado",50.0,"n"],[20.0,178.0,"o","p","Palumbo et al., 2020","P",null,0,"nao_declarado",50.0,"n"],[45.0,286.0,"o","p","Palumbo et al., 2020","P",null,0,"nao_declarado",50.0,"n"],[50.0,254.0,"o","p","Palumbo et al., 2020","P",null,0,"nao_declarado",50.0,"n"],[50.0,300.0,"o","p","Palumbo et al., 2020","P",null,0,"nao_declarado",50.0,"n"],[85.0,466.0,"o","p","Palumbo et al., 2020","P",null,0,"nao_declarado",50.0,"n"],[21.0,410.0,"o","p","Park et al., 2020","P",null,0,"nao_declarado",50.0,"n"],[21.0,420.0,"o","p","Park et al., 2020","P",null,0,"nao_declarado",50.0,"n"],[24.0,415.0,"o","p","Park et al., 2020","P",null,0,"nao_declarado",50.0,"n"],[24.0,430.0,"o","p","Park et al., 2020","P",null,0,"nao_declarado",50.0,"n"],[24.0,436.8,"o","p","Park et al., 2020","P",null,0,"nao_declarado",30.0,"c"],[40.5,268.9,"s","p","Fort et al., 2020","P",null,1,null,50.0,"p"],[35.5,342.5,"o","p","Tosic et al., 2020","P",null,0,"nao_declarado",50.0,"n"],[35.5,348.0,"r","p","Tosic et al., 2020","P",null,0,null,50.0,"n"],[35.5,346.0,"r","p","Tosic et al., 2020","P",null,0,null,50.0,"n"],[40.5,373.5,"o","p","Tosic et al., 2020","P",null,0,"nao_declarado",50.0,"n"],[40.5,373.0,"r","p","Tosic et al., 2020","P",null,0,null,50.0,"n"],[40.5,364.5,"r","p","Tosic et al., 2020","P",null,0,null,50.0,"n"],[30.0,430.8,"o","p","Alzard et al., 2021","P",null,0,"astm_type_i",50.0,"p"],[30.0,429.3,"r","p","Alzard et al., 2021","P",null,0,null,50.0,"p"],[30.0,487.3,"r","p","Alzard et al., 2021","P",null,0,null,50.0,"p"],[30.0,624.2,"r","p","Alzard et al., 2021","P",null,0,null,50.0,"p"],[30.0,503.2,"r","p","Alzard et al., 2021","P",null,0,null,50.0,"p"],[30.0,516.3,"r","p","Alzard et al., 2021","P",null,0,null,50.0,"p"],[30.0,301.8,"s","p","Alzard et al., 2021","P",null,0,null,50.0,"p"],[30.0,364.6,"s","p","Alzard et al., 2021","P",null,0,null,50.0,"p"],[30.0,390.2,"s","p","Alzard et al., 2021","P",null,0,null,50.0,"p"],[64.56,473.0,"g","p","Tang et al., 2021","N",null,0,null,50.0,"p"],[35.5,699.0,"o","p","Tang et al., 2021","P",null,0,"astm_type_i",50.0,"p"],[38.3,727.0,"r","p","Tang et al., 2021","P",null,0,null,50.0,"p"],[30.0,213.48,"o","p","Bertola et al., 2021","P",null,0,"cem_i",80.0,"d"],[28.0,264.18,"o","p","Imtiaz et al., 2021","P",null,0,"portland_sem_tipo",50.0,"p"],[28.0,261.31,"r","p","Imtiaz et al., 2021","P",null,0,null,50.0,"p"],[30.0,112.74,"g","p","Imtiaz et al., 2021","N",null,0,null,50.0,"p"],[27.0,111.38,"g","p","Imtiaz et al., 2021","N",null,0,null,50.0,"p"],[25.0,354.0,"o","p","Mariakova et al., 2022","P",350.47,0,"nao_declarado",50.0,"d"],[25.0,295.0,"r","p","Mariakova et al., 2022","P",291.47,1,null,50.0,"d"],[25.0,259.0,"r","p","Mariakova et al., 2022","P",255.47,1,null,50.0,"d"],[55.0,204.0,"g","p","Rabie et al., 2022","N",null,0,null,50.0,"p"],[30.0,280.66,"o","s","Li et al., 2022","P",null,0,"portland_sem_tipo",50.0,"n"],[35.3,413.9,"o","p","Ji et al., 2022","P",null,0,"cem_ii",50.0,"n"],[35.87,439.56,"o","p","Onyelowe et al., 2022","P",null,0,"portland_sem_tipo",50.0,"p"],[21.89,372.62,"o","p","Onyelowe et al., 2022","P",null,0,"portland_sem_tipo",50.0,"p"],[25.93,390.88,"o","p","Onyelowe et al., 2022","P",null,0,"portland_sem_tipo",50.0,"p"],[57.92,342.2,"o","p","Onyelowe et al., 2022","P",null,0,"portland_sem_tipo",50.0,"p"],[50.07,433.9,"o","p","Onyelowe et al., 2022","P",null,0,"portland_sem_tipo",50.0,"p"],[43.5,259.7,"o","p","Zhao et al., 2022","P",null,0,"cem_i",40.0,"d"],[46.5,258.5,"r","p","Zhao et al., 2022","P",null,0,null,40.0,"d"],[48.0,257.4,"r","p","Zhao et al., 2022","P",null,0,null,40.0,"d"],[45.0,252.2,"s","p","Zhao et al., 2022","P",null,0,null,40.0,"d"],[43.0,245.8,"s","p","Zhao et al., 2022","P",null,0,null,40.0,"d"],[46.0,251.0,"s","p","Zhao et al., 2022","P",null,0,null,40.0,"d"],[44.0,244.7,"s","p","Zhao et al., 2022","P",null,0,null,40.0,"d"],[41.45,417.36,"o","s","Lei et al., 2022","P",413.21,0,"gb_po",50.0,"p"],[29.15,394.06,"r","s","Lei et al., 2022","P",387.84,0,null,50.0,"p"],[45.0,229.5,"o","p","Kvocka et al., 2022","P",null,0,"cem_ii_b",75.0,"n"],[49.0,127.4,"o","p","Kvocka et al., 2022","P",null,0,"cem_iii",75.0,"n"],[45.0,247.5,"o","p","Kvocka et al., 2022","P",null,0,"cem_ii_b",75.0,"n"],[49.0,137.2,"o","p","Kvocka et al., 2022","P",null,0,"cem_iii",75.0,"n"],[42.0,251.9,"r","p","Kvocka et al., 2022","P",205.8,0,null,75.0,"n"],[39.0,151.7,"r","p","Kvocka et al., 2022","P",105.3,0,null,75.0,"n"],[42.0,271.0,"r","p","Kvocka et al., 2022","P",226.8,0,null,75.0,"n"],[37.0,158.2,"r","p","Kvocka et al., 2022","P",114.7,0,null,75.0,"n"],[60.0,447.4,"o","s","Wang et al., 2023","P",null,0,"nao_declarado",75.0,"n"],[70.13,335.09,"r","s","Starczyk-Kolbyk & Malek, 2023","P",null,0,null,50.0,"n"],[58.0,767.4,"c","p","Backes et al., 2023","P",713.5,0,null,100.0,"d"],[58.0,914.9,"c","p","Backes et al., 2023","P",861.1,0,null,100.0,"d"],[35.0,427.1,"c","p","Backes et al., 2023","P",427.1,1,null,50.0,"d"],[47.6,393.09,"o","p","Moro, 2023","P",null,0,"portland_sem_tipo",50.0,"p"],[54.9,324.93,"s","p","Moro, 2023","P",null,0,null,50.0,"p"],[42.7,299.49,"s","p","Moro, 2023","P",null,0,null,50.0,"p"],[56.0,358.03,"s","p","Moro, 2023","P",null,0,null,50.0,"p"],[44.4,378.37,"r","p","Moro, 2023","P",369.73,0,null,50.0,"p"],[53.2,310.21,"r","p","Moro, 2023","P",301.57,0,null,50.0,"p"],[40.1,284.77,"r","p","Moro, 2023","P",276.13,0,null,50.0,"p"],[49.3,343.31,"r","p","Moro, 2023","P",334.67,0,null,50.0,"p"],[44.3,363.66,"r","p","Moro, 2023","P",346.38,0,null,50.0,"p"],[50.7,295.5,"r","p","Moro, 2023","P",278.22,0,null,50.0,"p"],[41.6,270.06,"r","p","Moro, 2023","P",252.78,0,null,50.0,"p"],[53.2,328.59,"r","p","Moro, 2023","P",311.31,0,null,50.0,"p"],[43.3,238.0,"g","p","Amari et al., 2024","N",null,0,null,50.0,"p"],[37.9,305.81,"o","p","Ma et al., 2024","P",null,0,"nao_declarado",100.0,"d"],[34.5,288.23,"o","p","Ma et al., 2024","P",null,0,"nao_declarado",100.0,"d"],[34.5,353.21,"o","p","Ma et al., 2024","P",null,0,"nao_declarado",100.0,"d"],[68.9,344.04,"o","p","Ma et al., 2024","P",null,0,"nao_declarado",100.0,"d"],[82.7,412.84,"o","p","Ma et al., 2024","P",null,0,"nao_declarado",100.0,"d"],[55.2,318.81,"o","p","Ma et al., 2024","P",null,0,"nao_declarado",100.0,"d"],[41.4,270.64,"o","p","Ma et al., 2024","P",null,0,"nao_declarado",100.0,"d"],[40.0,288.9,"o","s","Shi et al., 2024","P",null,0,"nao_declarado",75.0,"n"],[60.0,222.3,"o","s","Shi et al., 2024","P",null,0,"nao_declarado",75.0,"n"],[60.0,1165.0,"g","p","Roux et al., 2024","N",null,0,null,50.0,"p"],[44.0,528.0,"g","p","Roux et al., 2024","N",null,0,null,50.0,"p"],[41.7,489.7,"o","p","Ring et al., 2024","P",null,0,"cem_i",50.0,"p"],[41.5,478.1,"s","p","Ring et al., 2024","P",null,0,null,50.0,"p"],[37.2,466.4,"s","p","Ring et al., 2024","P",null,0,null,50.0,"p"],[37.0,443.1,"s","p","Ring et al., 2024","P",null,0,null,50.0,"p"],[34.6,419.8,"s","p","Ring et al., 2024","P",null,0,null,50.0,"p"],[20.0,237.32,"o","p","Zhao et al., 2024","P",null,0,"nao_declarado",50.0,"d"],[25.0,266.18,"o","p","Zhao et al., 2024","P",null,0,"nao_declarado",50.0,"d"],[30.0,295.0,"o","p","Zhao et al., 2024","P",null,0,"nao_declarado",50.0,"d"],[35.0,362.6,"o","p","Zhao et al., 2024","P",null,0,"nao_declarado",50.0,"d"],[50.0,511.0,"o","p","Zhao et al., 2024","P",null,0,"nao_declarado",50.0,"d"],[40.0,446.0,"c","p","Jolly et al., 2024","P",425.5,0,null,75.0,"d"],[30.0,420.2,"o","s","Ali et al., 2024","P",null,0,"nao_declarado",50.0,"d"],[72.9,196.0,"g","p","Almonayea et al., 2025","N",null,0,null,50.0,"p"],[70.0,185.0,"g","p","Almonayea et al., 2025","N",null,0,null,50.0,"p"],[71.0,230.0,"l","p","Roy et al., 2025","N",null,0,null,50.0,"n"],[50.0,92.0,"s","p","Cho & Chae, 2016","P",null,0,null,30.0,"d"],[50.0,145.0,"s","p","Cho & Chae, 2016","P",null,0,null,30.0,"d"],[50.0,149.0,"l","p","Cho & Chae, 2016","N",null,0,null,30.0,"d"],[24.0,253.6,"o","p","Cho & Chae, 2016","P",null,0,"nao_declarado",30.0,"d"],[24.0,329.37,"o","p","Baek et al., 2016","P",null,0,"nao_declarado",80.0,"d"],[27.0,353.02,"o","p","Baek et al., 2016","P",null,0,"nao_declarado",80.0,"d"],[30.0,383.77,"o","p","Baek et al., 2016","P",null,0,"nao_declarado",80.0,"d"],[35.0,406.71,"o","p","Baek et al., 2016","P",null,0,"nao_declarado",80.0,"d"],[40.0,429.65,"o","p","Baek et al., 2016","P",null,0,"nao_declarado",80.0,"d"],[50.0,508.39,"o","p","Baek et al., 2016","P",null,0,"nao_declarado",80.0,"d"],[25.0,432.8,"o","p","Abd Rashid et al., 2017","P",null,0,"nao_declarado",50.0,"d"],[35.0,451.4,"c","p","Penades-Pla et al., 2017","P",349.8,0,null,150.0,"d"],[50.0,558.3,"c","p","Penades-Pla et al., 2017","P",419.2,0,null,150.0,"d"],[24.0,364.9,"o","p","Kim et al., 2017","P",null,0,"portland_sem_tipo",50.0,"n"],[30.0,365.4,"s","p","Kim et al., 2017","P",null,0,null,50.0,"n"],[25.0,345.0,"o","p","Haigh, 2025","P",null,0,"as_gp",50.0,"n"],[29.0,315.0,"s","p","Haigh, 2025","P",null,0,null,50.0,"n"],[32.0,304.0,"s","p","Haigh, 2025","P",null,0,null,50.0,"n"],[25.0,264.62,"r","s","Kocak et al., 2024","P",null,0,null,50.0,"p"],[25.0,273.18,"o","s","Kocak et al., 2024","P",null,0,"cem_i",50.0,"p"],[25.0,302.39,"o","s","Mel et al., 2015","P",null,0,"portland_sem_tipo",50.0,"p"],[30.0,259.0,"o","p","Oh et al., 2023","P",null,0,"nao_declarado",50.0,"d"],[25.7,546.72,"g","s","Damrongwiriyanupap et al., 2022","N",null,0,null,50.0,"p"],[46.8,546.72,"g","s","Damrongwiriyanupap et al., 2022","N",null,0,null,50.0,"p"],[29.3,480.53,"g","s","Damrongwiriyanupap et al., 2022","N",null,0,null,50.0,"p"],[48.7,480.54,"g","s","Damrongwiriyanupap et al., 2022","N",null,0,null,50.0,"p"],[30.3,414.34,"g","s","Damrongwiriyanupap et al., 2022","N",null,0,null,50.0,"p"],[47.1,414.35,"g","s","Damrongwiriyanupap et al., 2022","N",null,0,null,50.0,"p"],[30.4,348.15,"g","s","Damrongwiriyanupap et al., 2022","N",null,0,null,50.0,"p"],[49.2,348.17,"g","s","Damrongwiriyanupap et al., 2022","N",null,0,null,50.0,"p"],[31.7,281.97,"g","s","Damrongwiriyanupap et al., 2022","N",null,0,null,50.0,"p"],[51.4,281.99,"g","s","Damrongwiriyanupap et al., 2022","N",null,0,null,50.0,"p"],[30.0,566.63,"c","p","Menna Barreto et al., 2021","P",553.05,0,null,48.6,"d"],[30.0,598.68,"c","p","Menna Barreto et al., 2021","P",581.71,0,null,76.0,"d"],[30.0,602.69,"c","p","Menna Barreto et al., 2021","P",582.32,0,null,109.5,"d"],[30.0,636.8,"c","p","Hajiesmaeili et al., 2019","P",null,0,null,100.0,"d"],[34.4,642.67,"c","p","Kontra et al., 2023","P",674.81,0,null,50.0,"n"],[35.0,364.0,"o","p","Jones & Li, 2024","P",null,0,"nao_declarado",25.0,"d"],[40.0,340.0,"o","s","Meng et al., 2023","P",null,0,"nao_declarado",75.0,"n"],[37.1,469.8,"s","p","Cunningham et al., 2021","P",null,0,null,50.0,"p"],[29.6,469.8,"s","p","Cunningham et al., 2021","P",null,0,null,50.0,"p"],[31.6,469.8,"s","p","Cunningham et al., 2021","P",null,0,null,50.0,"p"],[28.3,469.8,"s","p","Cunningham et al., 2021","P",null,0,null,50.0,"p"],[27.0,469.8,"s","p","Cunningham et al., 2021","P",null,0,null,50.0,"p"],[25.9,469.8,"s","p","Cunningham et al., 2021","P",null,0,null,50.0,"p"],[22.2,469.8,"s","p","Cunningham et al., 2021","P",null,0,null,50.0,"p"],[31.4,469.8,"s","p","Cunningham et al., 2021","P",null,0,null,50.0,"p"],[34.2,469.8,"s","p","Cunningham et al., 2021","P",null,0,null,50.0,"p"],[27.2,469.8,"s","p","Cunningham et al., 2021","P",null,0,null,50.0,"p"],[29.2,469.8,"s","p","Cunningham et al., 2021","P",null,0,null,50.0,"p"],[31.4,469.8,"s","p","Cunningham et al., 2021","P",null,0,null,50.0,"p"],[27.7,469.8,"s","p","Cunningham et al., 2021","P",null,0,null,50.0,"p"],[23.5,469.8,"s","p","Cunningham et al., 2021","P",null,0,null,50.0,"p"],[34.5,469.8,"s","p","Cunningham et al., 2021","P",null,0,null,50.0,"p"],[27.7,469.8,"s","p","Cunningham et al., 2021","P",null,0,null,50.0,"p"],[20.0,201.38,"o","p","Li & Zhu, 2022","P",null,0,"nao_declarado",50.0,"d"],[25.0,250.54,"o","p","Li & Zhu, 2022","P",null,0,"nao_declarado",50.0,"d"],[30.0,306.78,"o","p","Li & Zhu, 2022","P",null,0,"nao_declarado",50.0,"d"],[40.0,391.03,"o","p","Li & Zhu, 2022","P",null,0,"nao_declarado",50.0,"d"],[30.0,702.9,"c","s","Mitterpach et al., 2023","P",null,0,null,75.0,"n"],[30.0,493.3,"c","s","Mitterpach et al., 2023","P",null,0,null,75.0,"n"],[30.0,379.4,"c","s","Mitterpach et al., 2023","P",null,0,null,75.0,"n"],[25.0,230.5,"o","p","Sameer et al., 2020","P",null,0,"nao_declarado",50.0,"n"],[25.0,137.9,"r","p","Sameer et al., 2020","P",null,0,null,50.0,"n"],[25.0,232.8,"o","p","Sameer et al., 2020","P",null,0,"nao_declarado",50.0,"n"],[25.0,238.2,"r","p","Sameer et al., 2020","P",null,0,null,50.0,"n"],[25.0,521.1,"r","p","Zhang et al., 2023","P",null,0,null,75.0,"n"],[25.0,514.7,"r","p","Zhang et al., 2023","P",null,0,null,75.0,"n"],[25.0,489.1,"r","p","Zhang et al., 2023","P",null,0,null,75.0,"n"],[25.0,477.5,"r","p","Zhang et al., 2023","P",null,0,null,75.0,"n"],[25.0,457.1,"r","p","Zhang et al., 2023","P",null,0,null,75.0,"n"],[25.0,409.9,"r","p","Zhang et al., 2023","P",null,0,null,75.0,"n"],[25.0,391.0,"r","p","Zhang et al., 2023","P",null,0,null,75.0,"n"],[25.0,519.6,"r","p","Zhang et al., 2023","P",null,0,null,75.0,"n"],[25.0,514.7,"r","p","Zhang et al., 2023","P",null,0,null,75.0,"n"],[25.0,519.6,"r","p","Zhang et al., 2023","P",null,0,null,75.0,"n"],[25.0,517.1,"r","p","Zhang et al., 2023","P",null,0,null,75.0,"n"],[25.0,489.1,"r","p","Zhang et al., 2023","P",null,0,null,75.0,"n"],[42.5,347.2,"o","p","Rathnarajan et al., 2025","P",null,0,"cem_i",50.0,"p"],[44.5,348.8,"o","p","Rathnarajan et al., 2025","P",null,0,"cem_i",50.0,"p"],[44.8,256.9,"s","p","Rathnarajan et al., 2025","P",null,0,null,50.0,"p"],[42.0,257.9,"s","p","Rathnarajan et al., 2025","P",null,0,null,50.0,"p"],[50.0,256.3,"s","p","Rathnarajan et al., 2025","P",null,0,null,50.0,"p"],[46.0,258.2,"s","p","Rathnarajan et al., 2025","P",null,0,null,50.0,"p"],[55.0,301.2,"s","p","Rathnarajan et al., 2025","P",null,0,null,50.0,"p"],[65.0,280.5,"s","p","Rathnarajan et al., 2025","P",null,0,null,50.0,"p"],[60.0,281.3,"s","p","Rathnarajan et al., 2025","P",null,0,null,50.0,"p"],[45.7,249.1,"s","p","Rathnarajan et al., 2025","P",null,0,null,50.0,"p"],[43.6,249.8,"s","p","Rathnarajan et al., 2025","P",null,0,null,50.0,"p"],[54.0,273.4,"s","p","Rathnarajan et al., 2025","P",null,0,null,50.0,"p"],[52.0,274.1,"s","p","Rathnarajan et al., 2025","P",null,0,null,50.0,"p"],[53.5,235.8,"s","p","Rathnarajan et al., 2025","P",null,0,null,50.0,"p"],[55.0,236.3,"s","p","Rathnarajan et al., 2025","P",null,0,null,50.0,"p"],[50.5,296.8,"s","p","Rathnarajan et al., 2025","P",null,0,null,50.0,"p"],[52.0,297.6,"s","p","Rathnarajan et al., 2025","P",null,0,null,50.0,"p"],[44.0,270.9,"s","p","Rathnarajan et al., 2025","P",null,0,null,50.0,"p"],[50.8,271.4,"s","p","Rathnarajan et al., 2025","P",null,0,null,50.0,"p"],[73.2,1080.0,"g","p","Abdel-Gawwad et al., 2024","N",null,0,null,50.0,"p"],[65.2,625.0,"g","p","Abdel-Gawwad et al., 2024","N",null,0,null,50.0,"p"],[30.3,606.0,"g","p","Abdel-Gawwad et al., 2024","N",null,0,null,50.0,"p"],[72.3,888.0,"g","p","Abdel-Gawwad et al., 2024","N",null,0,null,50.0,"p"],[68.6,613.0,"g","p","Abdel-Gawwad et al., 2024","N",null,0,null,50.0,"p"],[22.1,331.0,"g","p","Abdel-Gawwad et al., 2024","N",null,0,null,50.0,"p"],[34.8,580.0,"g","p","Abdel-Gawwad et al., 2024","N",null,0,null,50.0,"p"],[67.7,613.0,"g","p","Abdel-Gawwad et al., 2024","N",null,0,null,50.0,"p"],[85.0,867.0,"g","p","Abdel-Gawwad et al., 2024","N",null,0,null,50.0,"p"],[61.8,620.0,"g","p","Abdel-Gawwad et al., 2024","N",null,0,null,50.0,"p"],[35.9,360.0,"g","p","Abdel-Gawwad et al., 2024","N",null,0,null,50.0,"p"],[32.0,795.2,"c","p","Villalba et al., 2024","P",null,0,null,50.0,"d"],[58.7,438.0,"s","s","Kanagaraj et al., 2023","P",null,0,null,50.0,"d"],[57.0,289.5,"l","p","Spagnuolo & Meda, 2024","N",null,0,null,75.0,"n"],[48.0,297.7,"o","p","Spagnuolo & Meda, 2024","P",null,0,"cem_iv",75.0,"n"],[46.89,185.0,"g","p","Irshidat et al., 2021","N",null,1,null,50.0,"p"],[42.45,183.2,"g","p","Irshidat et al., 2021","N",null,1,null,50.0,"p"],[39.72,186.1,"g","p","Irshidat et al., 2021","N",null,1,null,50.0,"p"],[34.73,182.2,"g","p","Irshidat et al., 2021","N",null,1,null,50.0,"p"],[41.41,187.1,"g","p","Irshidat et al., 2021","N",null,1,null,50.0,"p"],[35.23,181.1,"g","p","Irshidat et al., 2021","N",null,1,null,50.0,"p"],[45.9,188.1,"g","p","Irshidat et al., 2021","N",null,1,null,50.0,"p"],[27.92,180.1,"g","p","Irshidat et al., 2021","N",null,1,null,50.0,"p"],[43.28,190.2,"g","p","Irshidat et al., 2021","N",null,1,null,50.0,"p"],[26.58,178.0,"g","p","Irshidat et al., 2021","N",null,1,null,50.0,"p"],[41.63,192.1,"g","p","Irshidat et al., 2021","N",null,1,null,50.0,"p"],[25.27,176.2,"g","p","Irshidat et al., 2021","N",null,1,null,50.0,"p"],[44.52,217.55,"s","s","Amran et al., 2022","P",null,0,null,50.0,"p"],[40.0,408.0,"o","p","Arruda Junior et al., 2023","P",null,0,"cem_i",50.0,"p"],[44.0,343.2,"o","p","Arruda Junior et al., 2023","P",null,0,"cem_ii",50.0,"p"],[57.0,279.3,"s","p","Arruda Junior et al., 2023","P",null,0,null,50.0,"p"],[52.0,275.6,"s","p","Arruda Junior et al., 2023","P",null,0,null,50.0,"p"],[49.0,274.4,"s","p","Arruda Junior et al., 2023","P",null,0,null,50.0,"p"],[44.0,228.8,"s","p","Arruda Junior et al., 2023","P",null,0,null,50.0,"p"],[42.0,222.6,"s","p","Arruda Junior et al., 2023","P",null,0,null,50.0,"p"],[39.0,216.4,"s","p","Arruda Junior et al., 2023","P",null,0,null,50.0,"p"],[53.9,417.9,"o","p","Vaclavik et al., 2024","P",null,0,"cem_i",50.0,"p"],[49.4,376.5,"s","p","Vaclavik et al., 2024","P",null,0,null,50.0,"p"],[38.0,335.2,"s","p","Vaclavik et al., 2024","P",null,0,null,50.0,"p"],[29.8,293.9,"s","p","Vaclavik et al., 2024","P",null,0,null,50.0,"p"],[56.2,342.3,"o","p","Vaclavik et al., 2024","P",null,0,"cem_ii_a",50.0,"p"],[47.0,308.5,"s","p","Vaclavik et al., 2024","P",null,0,null,50.0,"p"],[43.1,274.7,"s","p","Vaclavik et al., 2024","P",null,0,null,50.0,"p"],[34.8,241.0,"s","p","Vaclavik et al., 2024","P",null,0,null,50.0,"p"],[51.5,273.0,"o","p","Vaclavik et al., 2024","P",null,0,"cem_iii",50.0,"p"],[49.2,246.2,"s","p","Vaclavik et al., 2024","P",null,0,null,50.0,"p"],[36.0,219.3,"s","p","Vaclavik et al., 2024","P",null,0,null,50.0,"p"],[26.6,192.5,"s","p","Vaclavik et al., 2024","P",null,0,null,50.0,"p"],[52.4,307.2,"o","p","Vaclavik et al., 2024","P",null,0,"cem_v",50.0,"p"],[48.5,276.9,"s","p","Vaclavik et al., 2024","P",null,0,null,50.0,"p"],[40.3,246.6,"s","p","Vaclavik et al., 2024","P",null,0,null,50.0,"p"],[32.4,216.4,"s","p","Vaclavik et al., 2024","P",null,0,null,50.0,"p"],[56.8,377.2,"s","p","Vaclavik et al., 2024","P",null,0,null,50.0,"p"],[48.0,336.6,"s","p","Vaclavik et al., 2024","P",null,0,null,50.0,"p"],[44.0,295.9,"s","p","Vaclavik et al., 2024","P",null,0,null,50.0,"p"],[53.6,309.2,"s","p","Vaclavik et al., 2024","P",null,0,null,50.0,"p"],[45.1,276.1,"s","p","Vaclavik et al., 2024","P",null,0,null,50.0,"p"],[37.9,243.0,"s","p","Vaclavik et al., 2024","P",null,0,null,50.0,"p"],[47.5,246.9,"s","p","Vaclavik et al., 2024","P",null,0,null,50.0,"p"],[40.9,220.7,"s","p","Vaclavik et al., 2024","P",null,0,null,50.0,"p"],[34.3,194.5,"s","p","Vaclavik et al., 2024","P",null,0,null,50.0,"p"],[51.3,277.6,"s","p","Vaclavik et al., 2024","P",null,0,null,50.0,"p"],[42.5,248.0,"s","p","Vaclavik et al., 2024","P",null,0,null,50.0,"p"],[36.2,218.4,"s","p","Vaclavik et al., 2024","P",null,0,null,50.0,"p"],[40.0,322.14,"o","p","Wu et al., 2024","P",null,0,"nao_declarado",100.0,"d"],[35.0,292.45,"o","p","Wu et al., 2024","P",null,0,"nao_declarado",100.0,"d"],[30.0,273.29,"o","p","Wu et al., 2024","P",null,0,"nao_declarado",100.0,"d"],[25.0,243.04,"o","p","Wu et al., 2024","P",null,0,"nao_declarado",100.0,"d"],[20.0,211.45,"o","p","Wu et al., 2024","P",null,0,"nao_declarado",100.0,"d"],[35.0,341.8,"c","p","Almirall et al., 2019","P",null,0,null,50.0,"n"],[35.0,534.7,"c","p","Almirall et al., 2019","P",null,0,null,50.0,"n"],[55.5,372.5,"r","p","Dadd et al., 2025","P",null,0,null,50.0,"p"],[47.91,335.0,"r","p","Dadd et al., 2025","P",null,0,null,50.0,"p"],[48.26,350.4,"r","p","Dadd et al., 2025","P",null,0,null,50.0,"p"],[35.0,693.0,"o","p","Teixeira et al., 2016","P",null,0,"portland_sem_tipo",50.0,"p"],[37.5,520.0,"s","p","Teixeira et al., 2016","P",null,0,null,50.0,"p"],[25.0,248.0,"o","p","Zastrow et al., 2017","P",null,0,"portland_sem_tipo",100.0,"d"],[35.0,361.0,"o","p","Jones & Li, 2023","P",null,0,"nao_declarado",25.0,"d"],[30.0,370.0,"c","s","Kuepfer et al., 2024","P",null,0,null,50.0,"n"],[30.0,248.0,"s","p","Driessen & Gronlund, 2024","P",null,0,null,50.0,"p"],[30.0,211.0,"s","p","Driessen & Gronlund, 2024","P",null,0,null,50.0,"p"],[20.0,340.23,"c","p","Tushar et al., 2023","P",null,0,null,50.0,"n"],[20.0,347.59,"c","p","Tushar et al., 2023","P",null,1,null,50.0,"n"],[20.0,338.45,"c","p","Tushar et al., 2023","P",null,1,null,50.0,"n"],[20.0,275.28,"c","p","Tushar et al., 2023","P",null,0,null,50.0,"n"],[20.0,281.69,"c","p","Tushar et al., 2023","P",null,0,null,50.0,"n"],[20.0,272.66,"c","p","Tushar et al., 2023","P",null,1,null,50.0,"n"],[20.0,279.9,"c","p","Tushar et al., 2023","P",null,1,null,50.0,"n"],[40.0,316.0,"o","p","Malami et al., 2024","P",297.53,0,"cem_i",100.0,"d"],[40.0,249.8,"s","p","Malami et al., 2024","P",233.97,0,null,100.0,"d"],[40.0,132.61,"s","p","Malami et al., 2024","P",122.28,0,null,100.0,"d"],[26.81,720.0,"o","p","Cunningham & Miller, 2020","P",null,0,"astm_type_ii_v",50.0,"p"],[26.41,537.0,"s","p","Cunningham & Miller, 2020","P",null,0,null,50.0,"p"],[21.54,493.0,"s","p","Cunningham & Miller, 2020","P",null,0,null,50.0,"p"],[25.0,250.0,"r","p","Mostert et al., 2020","P",null,0,null,50.0,"n"],[48.9,375.0,"s","p","Tian et al., 2024","P",null,0,null,50.0,"p"],[31.5,352.0,"s","p","Tian et al., 2024","P",null,0,null,50.0,"p"],[36.5,352.0,"s","p","Tian et al., 2024","P",null,0,null,50.0,"p"],[25.0,308.0,"s","p","Tian et al., 2024","P",null,0,null,50.0,"p"],[29.5,332.0,"s","p","Tian et al., 2024","P",null,0,null,50.0,"p"],[49.5,373.9,"o","p","Radovic et al., 2022","P",null,0,"cem_i",50.0,"d"],[50.0,315.7,"s","p","Radovic et al., 2022","P",null,0,null,50.0,"d"],[45.4,279.6,"s","p","Radovic et al., 2022","P",null,0,null,50.0,"d"],[46.4,256.7,"s","p","Radovic et al., 2022","P",null,0,null,50.0,"d"],[50.1,315.8,"s","p","Radovic et al., 2022","P",null,0,null,50.0,"d"],[61.8,285.0,"s","p","Radovic et al., 2022","P",null,0,null,50.0,"d"],[56.5,345.0,"o","p","Radovic et al., 2022","P",null,0,"cem_i",50.0,"d"],[52.3,276.4,"s","p","Radovic et al., 2022","P",null,0,null,50.0,"d"],[43.7,310.6,"s","p","Radovic et al., 2022","P",null,0,null,50.0,"d"],[58.0,285.3,"s","p","Radovic et al., 2022","P",null,0,null,50.0,"d"],[55.1,313.4,"s","p","Radovic et al., 2022","P",null,0,null,50.0,"d"],[64.0,438.8,"o","p","Radovic et al., 2022","P",null,0,"cem_i",50.0,"d"],[53.6,392.4,"o","p","Radovic et al., 2022","P",null,0,"cem_i",50.0,"d"],[43.0,347.8,"o","p","Radovic et al., 2022","P",null,0,"cem_i",50.0,"d"],[53.9,392.0,"s","p","Radovic et al., 2022","P",null,0,null,50.0,"d"],[45.0,351.3,"s","p","Radovic et al., 2022","P",null,0,null,50.0,"d"],[36.9,313.0,"s","p","Radovic et al., 2022","P",null,0,null,50.0,"d"],[50.6,361.6,"s","p","Radovic et al., 2022","P",null,0,null,50.0,"d"],[58.7,380.5,"o","p","Radovic et al., 2022","P",null,0,"cem_i",50.0,"d"],[47.2,361.5,"o","p","Radovic et al., 2022","P",null,0,"cem_i",50.0,"d"],[49.7,337.2,"s","p","Radovic et al., 2022","P",null,0,null,50.0,"d"],[42.4,321.6,"s","p","Radovic et al., 2022","P",null,0,null,50.0,"d"],[47.5,395.6,"o","p","Radovic et al., 2022","P",null,0,"cem_i",50.0,"d"],[43.2,355.1,"s","p","Radovic et al., 2022","P",null,0,null,50.0,"d"],[35.6,327.6,"s","p","Radovic et al., 2022","P",null,0,null,50.0,"d"],[34.47,537.9,"c","p","Tushar et al., 2022","P",null,0,null,60.0,"d"],[34.47,515.9,"c","p","Tushar et al., 2022","P",null,0,null,60.0,"d"],[34.47,440.6,"c","p","Tushar et al., 2022","P",null,0,null,60.0,"d"],[34.47,650.6,"c","p","Tushar et al., 2022","P",null,0,null,60.0,"d"],[34.47,539.8,"c","p","Tushar et al., 2022","P",null,0,null,60.0,"d"],[34.47,517.6,"c","p","Tushar et al., 2022","P",null,0,null,60.0,"d"],[34.47,429.0,"c","p","Tushar et al., 2022","P",null,0,null,60.0,"d"],[20.68,536.1,"c","p","Tushar et al., 2022","P",null,0,null,60.0,"d"],[20.68,517.8,"c","p","Tushar et al., 2022","P",null,0,null,60.0,"d"],[20.68,444.7,"c","p","Tushar et al., 2022","P",null,0,null,60.0,"d"],[20.68,503.0,"c","p","Tushar et al., 2022","P",null,0,null,60.0,"d"],[20.68,561.3,"c","p","Tushar et al., 2022","P",null,0,null,60.0,"d"],[34.47,557.9,"c","p","Tushar et al., 2022","P",null,0,null,60.0,"d"],[34.47,535.9,"c","p","Tushar et al., 2022","P",null,0,null,60.0,"d"],[34.47,447.9,"c","p","Tushar et al., 2022","P",null,0,null,60.0,"d"],[34.47,507.0,"c","p","Tushar et al., 2022","P",null,0,null,60.0,"d"],[34.47,566.0,"c","p","Tushar et al., 2022","P",null,0,null,60.0,"d"],[27.4,287.0,"r","p","Pavlů et al., 2025","P",160.2,0,null,50.0,"n"],[28.0,270.0,"s","s","Pineda et al., 2025","P",null,0,null,50.0,"p"],[35.5,208.0,"r","p","Pushkar et al., 2022","P",null,0,null,50.0,"c"],[32.46,264.1,"o","p","Los Santos-Ortega et al., 2023","P",null,0,"cem_ii_a",50.0,"p"],[29.12,264.1,"o","p","Los Santos-Ortega et al., 2023","P",null,0,"cem_ii_a",50.0,"p"],[24.13,245.9,"o","p","Los Santos-Ortega et al., 2023","P",null,0,"cem_ii_a",50.0,"p"],[40.0,525.8,"c","p","Penadés-Plà et al., 2018","P",428.2,0,null,120.0,"d"],[20.0,234.64,"o","s","Li et al., 2022","P",null,0,"portland_sem_tipo",50.0,"n"],[25.0,245.98,"o","s","Li et al., 2022","P",null,0,"portland_sem_tipo",50.0,"n"],[35.0,326.62,"o","s","Li et al., 2022","P",null,0,"portland_sem_tipo",50.0,"n"],[40.0,363.03,"o","s","Li et al., 2022","P",null,0,"portland_sem_tipo",50.0,"n"],[45.0,399.45,"o","s","Li et al., 2022","P",null,0,"portland_sem_tipo",50.0,"n"],[39.39,412.71,"r","s","Lei et al., 2022","P",408.27,0,null,50.0,"p"],[36.78,408.03,"r","s","Lei et al., 2022","P",403.24,0,null,50.0,"p"],[34.15,403.38,"r","s","Lei et al., 2022","P",398.2,0,null,50.0,"p"],[35.03,398.7,"r","s","Lei et al., 2022","P",393.04,0,null,50.0,"p"],[30.0,540.0,"c","p","Bento, 2016","P",529.0,0,null,50.0,"d"],[35.0,602.4,"c","p","Bento, 2016","P",590.8,0,null,50.0,"d"],[45.0,680.0,"c","p","Bento, 2016","P",667.1,0,null,50.0,"d"],[25.0,295.0,"o","p","Lara, 2024","P",null,0,"nao_declarado",50.0,"c"],[35.0,283.5,"c","p","Studzinski et al., 2024","P",null,0,null,50.0,"n"],[35.0,278.7,"c","p","Studzinski et al., 2024","P",null,0,null,50.0,"n"],[35.0,322.1,"c","p","Studzinski et al., 2024","P",null,0,null,50.0,"n"],[35.0,311.7,"c","p","Studzinski et al., 2024","P",null,0,null,50.0,"n"],[60.15,1303.7,"s","p","Lv et al., 2024","P",null,0,null,50.0,"p"],[42.15,1246.9,"s","p","Lv et al., 2024","P",null,0,null,50.0,"p"],[26.6,293.0,"l","s","Sahmenko et al., 2024","N",null,0,null,50.0,"p"],[35.5,316.0,"r","p","Jimenez et al., 2015","P",null,0,null,50.0,"p"],[41.2,410.0,"o","p","Jimenez et al., 2015","P",null,0,"cem_i",50.0,"p"],[43.7,381.0,"r","p","Jimenez et al., 2015","P",null,0,null,50.0,"p"],[33.1,359.8,"s","p","Manan et al., 2024","P",null,0,null,50.0,"p"],[80.0,401.78,"o","p","Lin et al., 2025","P",null,0,"nao_declarado",50.0,"p"],[40.6,192.0,"g","p","Hussain et al., 2025","N",null,0,null,30.0,"c"],[42.2,192.0,"g","p","Hussain et al., 2025","N",null,0,null,30.0,"c"],[35.5,284.4,"g","p","Nguyen et al., 2020","N",null,0,null,50.0,"p"],[36.9,288.5,"g","p","Nguyen et al., 2020","N",null,0,null,50.0,"p"],[75.87,104.0,"g","p","Sposito, 2024","N",null,0,null,50.0,"n"],[90.38,112.0,"g","p","Sposito, 2024","N",null,0,null,50.0,"n"],[77.45,93.5,"g","p","Sposito, 2024","N",93.5,1,null,50.0,"n"],[86.35,93.9,"g","p","Sposito, 2024","N",93.9,1,null,50.0,"n"],[61.0,93.9,"g","p","Sposito, 2024","N",93.9,1,null,50.0,"n"],[47.5,250.2,"s","p","Buffenbarger et al., 2023","P",null,0,null,50.0,"n"],[61.7,310.7,"s","p","Buffenbarger et al., 2023","P",null,0,null,50.0,"n"],[45.7,222.1,"s","p","Buffenbarger et al., 2023","P",null,0,null,50.0,"n"],[51.2,245.7,"s","p","Buffenbarger et al., 2023","P",null,0,null,50.0,"n"],[48.89,482.2,"o","p","Cunningham et al., 2025","P",null,0,"portland_sem_tipo",50.0,"p"],[50.49,459.8,"s","p","Cunningham et al., 2025","P",457.1,0,null,50.0,"p"],[45.55,459.9,"s","p","Cunningham et al., 2025","P",456.3,0,null,50.0,"p"],[43.95,416.2,"s","p","Cunningham et al., 2025","P",408.0,0,null,50.0,"p"],[26.54,416.2,"s","p","Cunningham et al., 2025","P",405.3,0,null,50.0,"p"],[52.35,460.1,"s","p","Cunningham et al., 2025","P",459.5,0,null,50.0,"p"],[53.95,416.1,"s","p","Cunningham et al., 2025","P",414.4,0,null,50.0,"p"],[49.5,416.1,"s","p","Cunningham et al., 2025","P",414.4,0,null,50.0,"p"],[108.27,443.33,"u","s","Zhang et al., 2025","P",null,0,null,50.0,"p"],[108.93,443.05,"u","s","Zhang et al., 2025","P",null,0,null,50.0,"p"],[109.33,442.78,"u","s","Zhang et al., 2025","P",null,0,null,50.0,"p"],[109.53,442.5,"u","s","Zhang et al., 2025","P",null,0,null,50.0,"p"],[48.7,1193.0,"o","p","Tefa et al., 2025","P",null,0,"cem_iv",50.0,"n"],[45.9,895.0,"o","p","Tefa et al., 2025","P",null,0,"cem_iv",50.0,"n"],[35.8,458.0,"s","p","Tefa et al., 2025","P",null,0,null,50.0,"n"],[40.69,348.94,"g","s","Raj R et al., 2025","N",null,0,null,50.0,"p"],[47.07,349.67,"g","s","Raj R et al., 2025","N",null,0,null,50.0,"p"],[53.81,350.41,"g","s","Raj R et al., 2025","N",null,0,null,50.0,"p"],[58.14,351.14,"g","s","Raj R et al., 2025","N",null,0,null,50.0,"p"],[56.26,352.6,"g","s","Raj R et al., 2025","N",null,0,null,50.0,"p"],[37.7,168.6,"g","s","Kanagaraj et al., 2023","N",null,0,null,50.0,"p"],[39.5,168.6,"g","s","Kanagaraj et al., 2023","N",null,0,null,50.0,"p"],[41.2,315.3,"g","s","Kanagaraj et al., 2023","N",null,0,null,50.0,"p"],[42.9,315.3,"g","s","Kanagaraj et al., 2023","N",null,0,null,50.0,"p"],[43.9,461.2,"g","s","Kanagaraj et al., 2023","N",null,0,null,50.0,"p"],[46.7,461.2,"g","s","Kanagaraj et al., 2023","N",null,0,null,50.0,"p"],[20.0,362.8,"g","p","Abdulkareem et al., 2021","N",null,0,null,40.0,"d"],[24.9,604.8,"g","p","Abdulkareem et al., 2021","N",null,0,null,40.0,"d"],[20.0,330.9,"o","s","Ma et al., 2021","P",null,0,"nao_declarado",75.0,"n"],[25.0,388.5,"o","s","Ma et al., 2021","P",null,0,"nao_declarado",75.0,"n"],[30.0,425.3,"o","s","Ma et al., 2021","P",null,0,"nao_declarado",75.0,"n"],[35.0,477.8,"o","s","Ma et al., 2021","P",null,0,"nao_declarado",75.0,"n"],[40.0,509.2,"o","s","Ma et al., 2021","P",null,0,"nao_declarado",75.0,"n"],[45.0,530.2,"o","s","Ma et al., 2021","P",null,0,"nao_declarado",75.0,"n"],[25.0,224.5,"s","p","Miller, 2021","P",null,0,null,75.0,"n"]];

  var UNIT_STATS = [{"kind":"derivado","cat":"m3","n":500},{"kind":"excluido","cat":"m3","n":36},{"kind":"nativo","cat":"m3","n":999},{"kind":"pendente","cat":"elemento","n":25},{"kind":"pendente","cat":"energia","n":4},{"kind":"pendente","cat":"ja_mpa","n":6},{"kind":"pendente","cat":"kg","n":23},{"kind":"pendente","cat":"m2","n":33},{"kind":"pendente","cat":"metro_linear","n":9},{"kind":"pendente","cat":"tonelada","n":43}];

  var UNIT_EXCLUDED = [{"row_id":2681,"estudo":"Habibi et al., 2024","material":"Concreto circular (RCA + sílica ativa + GGBS) vs concreto convencional","fck":33.4,"co2":249.0,"unidade":"kg CO2-eq/m3","motivo":"HABIBI 2681: 249 = GWP do circular com fim de vida escalado para a vida util do convencional (Tab.3 'Circular (38-Y SL)'; 354 x 37,9/53,7); a mesma mistura (fck 33,4) ja esta na linha 131 (297, berco-a-porta) -> duplicado com outra fronteira"},{"row_id":5050,"estudo":"Braga, 2018","material":"Estrutura de concreto armado VC com alvenaria ceramica fck=25 MPa","fck":25.0,"co2":267.0,"unidade":"kg CO2-eq/m3 de concreto","motivo":"E2: mesmo factor generico da DAP Votorantim (25 MPa x 267) da linha 62, aplicado a outro sistema"},{"row_id":5055,"estudo":"Isaia, 2021","material":"Concreto REF (referencia s/ filler calcario)","fck":127.2,"co2":597.24,"unidade":"kgCO2eq/m3","motivo":"E2: mesmo traco e mesmo CO2 da linha 65, com o fck aos 91 d; fica o par aos 28 d"},{"row_id":5055,"estudo":"Isaia, 2021","material":"Concreto FC50 (50% filler calcario)","fck":87.8,"co2":377.41,"unidade":"kgCO2eq/m3","motivo":"E2: mesmo traco e mesmo CO2 da linha 67, com o fck aos 91 d; fica o par aos 28 d"},{"row_id":5055,"estudo":"Isaia, 2021","material":"Concreto FC60 (60% filler calcario)","fck":65.7,"co2":325.09,"unidade":"kgCO2eq/m3","motivo":"E2: mesmo traco e mesmo CO2 da linha 69, com o fck aos 91 d; fica o par aos 28 d"},{"row_id":5055,"estudo":"Isaia, 2021","material":"Concreto FC60CH10 (60% filler + 10% cal hidratada)","fck":88.6,"co2":361.27,"unidade":"kgCO2eq/m3","motivo":"E2: mesmo traco e mesmo CO2 da linha 71, com o fck aos 91 d; fica o par aos 28 d"},{"row_id":5055,"estudo":"Isaia, 2021","material":"Concreto FC70CV10 (70% filler + 10% cinza volante)","fck":51.8,"co2":212.83,"unidade":"kgCO2eq/m3","motivo":"E2: mesmo traco e mesmo CO2 da linha 73, com o fck aos 91 d; fica o par aos 28 d"},{"row_id":5055,"estudo":"Isaia, 2021","material":"Concreto FC70CV10CH10 (70% filler + 10% CV + 10% CH)","fck":43.5,"co2":250.3,"unidade":"kgCO2eq/m3","motivo":"E2: mesmo traco e mesmo CO2 da linha 75, com o fck aos 91 d; fica o par aos 28 d"},{"row_id":2611,"estudo":"Cong et al., 2024","material":"GGBS-A (geopolimero base escoria de alto-forno, 30 MPa, traco A1)","fck":30.0,"co2":19.944,"unidade":"kg CO2-eq/m3 [RELABEL 2026-09-13: unidade original ja e por 1m3 de concreto (Tabela 14, coluna \"OC (kg/m3)\") -- valor nao alterado]","motivo":"E1: 19,944 (Table 14) e o CO2 do GPC dividido por 18 ciclos de 50 anos em acido sulfurico; o valor por m3 so existe na Fig.8"},{"row_id":2703,"estudo":"Kim et al., 2016","material":"Betao 100% OPC, medido fisicamente (Type 1)","fck":29.6,"co2":342.28,"unidade":"kg-CO2 eq/m3","motivo":"E2: duplica a linha 154 (mesmo traco 100% OPC, mesmo fck e CO2)"},{"row_id":2703,"estudo":"Kim et al., 2016","material":"Betao OPC+BFS (30%), medido fisicamente (Type 2)","fck":33.2,"co2":259.14,"unidade":"kg-CO2 eq/m3 [CORRIGIDO 2026-09-24, lote CI_MPA: co2 estava trocado com a linha 153. Tabela 11 do artigo: Type2=OPC+BFS-geral(30%) pareia com Case5=259.14 (nao ","motivo":"E2: duplica a linha 158 (mesmo traco OPC+BFS 30%, mesmo fck e CO2)"},{"row_id":2703,"estudo":"Kim et al., 2016","material":"Betao OPC+W-BFS (30%, aditivo residuo), medido fisicamente (Type 3)","fck":38.6,"co2":263.24,"unidade":"kg-CO2 eq/m3 [CORRIGIDO 2026-09-24, lote CI_MPA: co2 estava trocado com a linha 152. Tabela 11 do artigo: Type3(rotulado 4)=OPC+W-BFS(30%) pareia com Case4=263.","motivo":"E2: duplica a linha 157 (mesmo traco OPC+W-BFS 30%, mesmo fck e CO2)"},{"row_id":2695,"estudo":"Jang et al., 2022","material":"Concreto pronto (RMC), fator de emissao LCI coreano (KEITI) - classe 24 MPa","fck":24.0,"co2":414.0,"unidade":"kg CO2/m3","motivo":"F34 2026-10-17: mesmo factor KEITI/LCI DB coreano (24 MPa, 414 kg CO2/m3) que a 2694 ja usa: o par conta-se uma so vez (F34, Kie 2026-10-17)"},{"row_id":2891,"estudo":"Asensio et al., 2023","material":"TRC (textile-reinforced concrete), baseado no footbridge de referencia de Albstadt-Ebingen","fck":60.0,"co2":1029.5,"unidade":"kg CO2-eq/m3 [DERIVADO 2026-09-11: total CO2 (Tab.6) dividido pelo volume de betao (Tab.5) -- ver observacoes]","motivo":"revisao 2026-09-27: o total 2584 kg (Tab.6) inclui o guarda-corpo de aco galvanizado (\"increases emissions by 10% due to the production of the galvanized steel railing\", p.7717), cuja parcela nao e publicada; massa implicita 7,6 t/2,51 m3 = 3.028 kg/m3 vs 2.500 declarado. O unico percentual (10%) e incoerente com a Tab.6 (TRC emite 13% MENOS que 3DPC). Antes: 1029,5"},{"row_id":3215,"estudo":"Mekky et al., 2024","material":"concreto de controlo (CM) + cenario de aterro de lama de esgoto","fck":33.35,"co2":10300.0,"unidade":"kg CO2 eq (GWP, cenario 1: CM + aterro de lama de esgoto)","motivo":"revisao 2026-09-27 (leitura integral do PDF): incoerente com o proprio inventario (10.300 kg/m3 com 380 kg de cimento; cenario inclui deposicao de lamas)"},{"row_id":3215,"estudo":"Mekky et al., 2024","material":"concreto com 5% biochar de lama de esgoto (ASB) substituindo cimento","fck":31.9,"co2":6980.0,"unidade":"kg CO2 eq (GWP, cenario 2: 5% ASB - biochar de lama de esgoto)","motivo":"revisao 2026-09-27 (leitura integral do PDF): incoerente com o proprio inventario (10.300 kg/m3 com 380 kg de cimento; cenario inclui deposicao de lamas)"},{"row_id":3237,"estudo":"Kanagaraj et al., 2023","material":"SCLGC - concreto geopolimerico autocompactavel leve com agregado de argila expandida (ECA)","fck":47.0,"co2":231.2,"unidade":"kg CO2/m3 (convertido de 0,2312 t-CO2/m3, texto sec.6.3.3)","motivo":"KANAGARAJ 3237: 231,2 kg/m3 e um GPC generico 'segundo a proposta' de Alsalman 2021, nao corresponde a nenhuma mistura da Tab.2 (as ECA0 dao 168,6/315,2/461,0); o fck 47 e de uma mistura SCLGC com argila expandida, sem factor de CO2 -> par mistura duas misturas"},{"row_id":3818,"estudo":"Ye et al., 2024","material":"RC (concreto armado convencional, referencia com armadura, impressao 3D vs. betonagem)","fck":40.0,"co2":885.13,"unidade":"kg CO2-eq/m3","motivo":"E2/D1: RC com aco (885,13 = 318,13 + 567,01 do varao); o mesmo traco sem aco ja esta na linha 1107 (RC-0)"},{"row_id":3881,"estudo":"Han et al., 2019","material":"Concreto estrutural (media de corpos de prova de laboratorio, 7 anos de dados, Indonesia)","fck":35.0,"co2":63000.0,"unidade":"[DERIVADO] kg CO2/ano (pico 2017; = 20 m3 cimento (Fig.4) x 3,15 t/m3 densidade padrao)","motivo":"revisao 2026-09-27 (leitura integral do PDF): PAR_NAO_CONVERTIVEL: fck 35 MPa = media das resistencias registadas em 7 anos (usada para estimar o teor de cimento pelo ACI). O CO2 so existe em 'm3' (Eq.1 aplica factor massa/massa a um VOLUME de cimento; Fig.4 eixo 'CO2 emission (m3)'). Conversao para kg exige a massa volumica do cimento, que o artigo nao imprime. Pela excepcao 5b ja autorizada pela Kie para esta linha (3,15 t/m3), a intensidade por m3 sai directamente das constantes impressas, sem leitura de grafico: 0,204 m3 cimento/m3 betao x 3,15 t/m3 x 0,95 (clinquer) x 0,5 tCO2/t = 0,305 t"},{"row_id":4263,"estudo":"Mostafaei et al., 2025","material":"Concreto de barragem, resistencia de projeto de 20 MPa","fck":20.0,"co2":304.7,"unidade":"kg CO2-eq/m3 [DERIVADO 2026-09-11: rotulo impresso Fig.11 (ton CO2eq/m largura) x1000 / volume por m de largura (Secao 4.4) -- ver observacoes]","motivo":"MOSTAFAEI 4263 (decisao da Kie 2026-10-09, opcao a): a Fig.11 (303/348/422/497 t CO2/m de barragem) nao tem fronteira identificavel - caso-base: construcao 355 t, betao >305 t (p.8, Tab.3), Fig.3 341,2 kg/m3 (=305 t/895 m3, classe 30 MPa por deducao), mas a Fig.11 da 348 t aos 30 MPa; total/volume nao e o CO2 do betao"},{"row_id":4263,"estudo":"Mostafaei et al., 2025","material":"Concreto de barragem, resistencia de projeto de 30 MPa","fck":30.0,"co2":388.7,"unidade":"kg CO2-eq/m3 [DERIVADO 2026-09-11: rotulo impresso Fig.11 (ton CO2eq/m largura) x1000 / volume por m de largura (Secao 4.4) -- ver observacoes]","motivo":"MOSTAFAEI 4263 (decisao da Kie 2026-10-09, opcao a): a Fig.11 (303/348/422/497 t CO2/m de barragem) nao tem fronteira identificavel - caso-base: construcao 355 t, betao >305 t (p.8, Tab.3), Fig.3 341,2 kg/m3 (=305 t/895 m3, classe 30 MPa por deducao), mas a Fig.11 da 348 t aos 30 MPa; total/volume nao e o CO2 do betao"},{"row_id":4263,"estudo":"Mostafaei et al., 2025","material":"Concreto de barragem, resistencia de projeto de 40 MPa","fck":40.0,"co2":473.9,"unidade":"kg CO2-eq/m3 [DERIVADO 2026-09-11: rotulo impresso Fig.11 (ton CO2eq/m largura) x1000 / volume por m de largura (Secao 4.4) -- ver observacoes]","motivo":"MOSTAFAEI 4263 (decisao da Kie 2026-10-09, opcao a): a Fig.11 (303/348/422/497 t CO2/m de barragem) nao tem fronteira identificavel - caso-base: construcao 355 t, betao >305 t (p.8, Tab.3), Fig.3 341,2 kg/m3 (=305 t/895 m3, classe 30 MPa por deducao), mas a Fig.11 da 348 t aos 30 MPa; total/volume nao e o CO2 do betao"},{"row_id":4263,"estudo":"Mostafaei et al., 2025","material":"Concreto de barragem, resistencia de projeto de 50 MPa","fck":50.0,"co2":560.2,"unidade":"kg CO2-eq/m3 [DERIVADO 2026-09-11: rotulo impresso Fig.11 (ton CO2eq/m largura) x1000 / volume por m de largura (Secao 4.4) -- ver observacoes]","motivo":"MOSTAFAEI 4263 (decisao da Kie 2026-10-09, opcao a): a Fig.11 (303/348/422/497 t CO2/m de barragem) nao tem fronteira identificavel - caso-base: construcao 355 t, betao >305 t (p.8, Tab.3), Fig.3 341,2 kg/m3 (=305 t/895 m3, classe 30 MPa por deducao), mas a Fig.11 da 348 t aos 30 MPa; total/volume nao e o CO2 do betao"},{"row_id":4476,"estudo":"Faridmehr et al., 2021","material":"AAM argamassa alcali-ativada Mix 28: FA50%+GBFS50%","fck":80.46,"co2":54.55,"unidade":"kg CO2/m3","motivo":"E2: o proprio artigo repete a Mix 6 como Mix 28 (mesma composicao, fck e CO2) - fica a linha 1396"},{"row_id":4476,"estudo":"Faridmehr et al., 2021","material":"AAM argamassa alcali-ativada Mix 33: GBFS50%+POFA50%","fck":55.64,"co2":77.68,"unidade":"kg CO2/m3","motivo":"E2: o proprio artigo repete a Mix 15 como Mix 33 (mesma composicao, fck e CO2) - fica a linha 1405"},{"row_id":4706,"estudo":"Passoni et al., 2022","material":"Concreto C25/30 -- fundacoes do exoesqueleto de reforco sismico, solucoes Timber Shell e Steel Diagrid (67.29 m3)","fck":25.0,"co2":1297.4,"unidade":"[DERIVADO] kg CO2eq/m3 (concreto C25/30 das fundacoes, modulos A1-A3)","motivo":"revisao 2026-09-27 (leitura integral do PDF): PAR_NAO_CONVERTIVEL: Confirma a decisao da Kie de 2026-09-26. fck: betao C25/30 (classe de projecto) nas fundacoes (67,29 m3 Timber/Diagrid; 95,31 m3 Steel/RC Walls) e superestrutura RC Walls (70,88 m3) - Tab.A1 p.29. CO2 so em totais por solucao (GWP A1-A3: 0,21/1,07/1,64/2,27 x10^5 kgCO2eq, p.17) e na Fig.9(ii), onde a parcela 'concrete C25/30' e uma barra empilhada SEM rotulo proprio; os rotulos '8.73x10^4' e '8.54x10^4' estao no painel PERT (MJ), nao no GWP. O eixo GWP tem escala, mas a leitura da barra verde do betao da ~1,0x10^3 kgCO2eq/m3 (e"},{"row_id":4706,"estudo":"Passoni et al., 2022","material":"Concreto C25/30 -- fundacoes do exoesqueleto de reforco sismico, solucoes Steel Walls e RC Walls (95.31 m3)","fck":25.0,"co2":896.0,"unidade":"[DERIVADO] kg CO2eq/m3 (concreto C25/30 das fundacoes, modulos A1-A3)","motivo":"revisao 2026-09-27 (leitura integral do PDF): PAR_NAO_CONVERTIVEL: Confirma a decisao da Kie de 2026-09-26. fck: betao C25/30 (classe de projecto) nas fundacoes (67,29 m3 Timber/Diagrid; 95,31 m3 Steel/RC Walls) e superestrutura RC Walls (70,88 m3) - Tab.A1 p.29. CO2 so em totais por solucao (GWP A1-A3: 0,21/1,07/1,64/2,27 x10^5 kgCO2eq, p.17) e na Fig.9(ii), onde a parcela 'concrete C25/30' e uma barra empilhada SEM rotulo proprio; os rotulos '8.73x10^4' e '8.54x10^4' estao no painel PERT (MJ), nao no GWP. O eixo GWP tem escala, mas a leitura da barra verde do betao da ~1,0x10^3 kgCO2eq/m3 (e"},{"row_id":4754,"estudo":"Maury-Ramirez & De Belie, 2023","material":"Eco-concreto com 50% escoria de alto-forno (BFS) — vigas aereas e de fundacao, casa sustentavel, Santiago de Cali","fck":28.0,"co2":15.8,"unidade":"kg CO2/m3","motivo":"E1: 15,8 kg CO2/m3 impossivel para 182,6 kg de cimento/m3; o eixo da Fig.4 nao tem unidade"},{"row_id":4754,"estudo":"Maury-Ramirez & De Belie, 2023","material":"Eco-concreto com 50% escoria de alto-forno (BFS) — colunas, casa sustentavel, Santiago de Cali","fck":28.0,"co2":20.1,"unidade":"kg CO2/m3","motivo":"E1: 20,1 kg CO2/m3 impossivel para 182,6 kg de cimento/m3; o eixo da Fig.4 nao tem unidade"},{"row_id":4766,"estudo":"Ma et al., 2024","material":"Concreto estrutural — Mild Reinforced Beams and Slabs (edificio alto hibrido aco-concreto, Chicago, 60 andares)","fck":37.9,"co2":305.81,"unidade":"kg CO2eq/m3 (A-D, cradle-to-grave, base GaBi/NRMCA EPD via Tally)","motivo":"E2: mesma classe 5500 psi e mesmo factor da linha 1758 (dois elementos do mesmo edificio)"},{"row_id":5029,"estudo":"Hora, 2021","material":"Concreto usinado (cimento CP II-F, referencia) para pavimento de ciclovia -- producao apenas","fck":20.0,"co2":190.7,"unidade":"kg CO2-eq/m3 [PAR NOVO 2026-09-11, nao capturado nas extracoes anteriores por truncagem do read_file_content -- ver nota da linha 606 do mesmo row_id]. Valor im","motivo":"E1: as Tabelas 27-29 dao totais da ciclovia (588 m3) com os valores uma linha acima do rotulo; o numero gravado e a eutrofizacao, nao o GWP por m3"},{"row_id":5029,"estudo":"Hora, 2021","material":"Concreto usinado com cimento CP IV (menor teor de clinquer) para pavimento de ciclovia -- producao apenas","fck":20.0,"co2":112.3,"unidade":"kg CO2-eq/m3 [PAR NOVO 2026-09-11, nao capturado nas extracoes anteriores por truncagem do read_file_content -- ver nota da linha 606 do mesmo row_id]. Valor im","motivo":"E1: as Tabelas 27-29 dao totais da ciclovia (588 m3) com os valores uma linha acima do rotulo; o numero gravado e a eutrofizacao, nao o GWP por m3"},{"row_id":5029,"estudo":"Hora, 2021","material":"Concreto usinado com cimento CP V ARI (maior teor de clinquer) para pavimento de ciclovia -- producao apenas","fck":20.0,"co2":200.1,"unidade":"kg CO2-eq/m3 [PAR NOVO 2026-09-11, nao capturado nas extracoes anteriores por truncagem do read_file_content -- ver nota da linha 606 do mesmo row_id]. Valor im","motivo":"E1: as Tabelas 27-29 dao totais da ciclovia (588 m3) com os valores uma linha acima do rotulo; o numero gravado e a eutrofizacao, nao o GWP por m3"},{"row_id":5029,"estudo":"Hora, 2021","material":"Concreto usinado com 50% do agregado graudo substituido por reciclado de concreto (ARC-50%) -- producao+transporte","fck":20.0,"co2":175.0,"unidade":"kg CO2-eq/m3 [PAR NOVO 2026-09-11, nao capturado nas extracoes anteriores por truncagem do read_file_content -- ver nota da linha 606 do mesmo row_id]. Valor im","motivo":"E1: as Tabelas 27-29 dao totais da ciclovia (588 m3) com os valores uma linha acima do rotulo; o numero gravado e a eutrofizacao, nao o GWP por m3"},{"row_id":5029,"estudo":"Hora, 2021","material":"Concreto usinado com 100% do agregado graudo substituido por reciclado de concreto (ARC-100%) -- producao+transporte","fck":20.0,"co2":158.2,"unidade":"kg CO2-eq/m3 [PAR NOVO 2026-09-11, nao capturado nas extracoes anteriores por truncagem do read_file_content -- ver nota da linha 606 do mesmo row_id]. Valor im","motivo":"E1: as Tabelas 27-29 dao totais da ciclovia (588 m3) com os valores uma linha acima do rotulo; o numero gravado e a eutrofizacao, nao o GWP por m3"},{"row_id":5029,"estudo":"Hora, 2021","material":"Concreto 'Ideal' (cimento CP IV + 100% agregado graudo reciclado, combinados) -- producao+transporte","fck":20.0,"co2":79.81,"unidade":"kg CO2-eq/m3 [PAR NOVO 2026-09-11, nao capturado nas extracoes anteriores por truncagem do read_file_content -- ver nota da linha 606 do mesmo row_id]. Valor im","motivo":"E1: as Tabelas 27-29 dao totais da ciclovia (588 m3) com os valores uma linha acima do rotulo; o numero gravado e a eutrofizacao, nao o GWP por m3"}];
  /* Resultados do modelo multinível (rma.mv REML, metafor) para o forest por
     família — F28, Kiê 2026-10-16. Gerado no repositório da RSL por
     metanalise/exportar_forest_site.R (metanalise/resultados/forest_site.json):
     um ajuste por combinação de filtros, chave 'estrato|base|co2|indicador'
     (estrato ps/p/s, base todos/portland, co2 sem/com, indicador ci/cit). */
  var MODELO = {"gerado":"2026-11-30","metodo":"rma.mv REML, random = ~1 | estudo/obs_id (metafor)","pares":1498,"cenarios":{"ps|todos|sem|ci":{"k":1449,"estudos":388,"global":{"mu":10.1917,"lb":9.63698,"ub":10.7464,"pi_lb":0.544842,"pi_ub":19.8385,"i2":99.9333},"familias":{"biobase":{"mu":4.608,"lb":-10.501,"ub":19.717,"k":1,"estudos":1},"concreto_armado":{"mu":15.5856,"lb":13.7686,"ub":17.4026,"k":91,"estudos":39},"geopolimero":{"mu":5.39331,"lb":4.23549,"ub":6.55113,"k":202,"estudos":56},"ligantes":{"mu":10.9927,"lb":8.19957,"ub":13.7857,"k":22,"estudos":10},"opc":{"mu":10.7888,"lb":10.1435,"ub":11.4342,"k":499,"estudos":245},"reciclado":{"mu":11.2716,"lb":10.3678,"ub":12.1754,"k":181,"estudos":68},"scm":{"mu":9.27,"lb":8.52604,"ub":10.014,"k":414,"estudos":110},"uhpc":{"mu":8.08146,"lb":6.17961,"ub":9.9833,"k":39,"estudos":16}}},"p|todos|sem|ci":{"k":1113,"estudos":302,"global":{"mu":10.5356,"lb":9.8709,"ub":11.2004,"pi_lb":0.319125,"pi_ub":20.7521,"i2":99.9528},"familias":{"concreto_armado":{"mu":15.5293,"lb":13.4782,"ub":17.5804,"k":82,"estudos":34},"geopolimero":{"mu":5.15979,"lb":3.80395,"ub":6.51562,"k":166,"estudos":45},"ligantes":{"mu":11.6684,"lb":8.46473,"ub":14.8722,"k":17,"estudos":9},"opc":{"mu":11.1628,"lb":10.3911,"ub":11.9346,"k":401,"estudos":197},"reciclado":{"mu":11.4008,"lb":10.2885,"ub":12.513,"k":131,"estudos":54},"scm":{"mu":9.70294,"lb":8.83056,"ub":10.5753,"k":302,"estudos":85},"uhpc":{"mu":7.50493,"lb":3.75033,"ub":11.2595,"k":14,"estudos":7}}},"s|todos|sem|ci":{"k":336,"estudos":86,"global":{"mu":8.96282,"lb":8.10821,"ub":9.81743,"pi_lb":1.92832,"pi_ub":15.9973,"i2":98.5798},"familias":{"biobase":{"mu":4.608,"lb":-5.989,"ub":15.205,"k":1,"estudos":1},"concreto_armado":{"mu":16.1436,"lb":12.1778,"ub":20.1093,"k":9,"estudos":5},"geopolimero":{"mu":6.14284,"lb":4.22837,"ub":8.0573,"k":36,"estudos":11},"ligantes":{"mu":7.46762,"lb":2.31787,"ub":12.6174,"k":5,"estudos":1},"opc":{"mu":9.7097,"lb":8.63867,"ub":10.7807,"k":98,"estudos":48},"reciclado":{"mu":10.677,"lb":9.35971,"ub":11.9943,"k":50,"estudos":14},"scm":{"mu":7.5305,"lb":6.20291,"ub":8.85809,"k":112,"estudos":25},"uhpc":{"mu":7.7627,"lb":5.98239,"ub":9.543,"k":25,"estudos":9}}},"ps|portland|sem|ci":{"k":1224,"estudos":350,"global":{"mu":10.4679,"lb":9.9856,"ub":10.9503,"pi_lb":2.60583,"pi_ub":18.3301,"i2":99.8833},"familias":{"concreto_armado":{"mu":15.6957,"lb":14.2255,"ub":17.166,"k":91,"estudos":39},"opc":{"mu":10.3595,"lb":9.83406,"ub":10.8849,"k":499,"estudos":245},"reciclado":{"mu":10.8956,"lb":10.1561,"ub":11.6351,"k":181,"estudos":68},"scm":{"mu":8.72216,"lb":8.11264,"ub":9.33168,"k":414,"estudos":110},"uhpc":{"mu":7.85691,"lb":6.24152,"ub":9.47231,"k":39,"estudos":16}}},"p|portland|sem|ci":{"k":930,"estudos":272,"global":{"mu":10.7758,"lb":10.2232,"ub":11.3283,"pi_lb":2.86247,"pi_ub":18.6891,"i2":99.9084},"familias":{"concreto_armado":{"mu":15.6485,"lb":14.0499,"ub":17.247,"k":82,"estudos":34},"opc":{"mu":10.6204,"lb":10.019,"ub":11.2217,"k":401,"estudos":197},"reciclado":{"mu":10.9176,"lb":10.0427,"ub":11.7924,"k":131,"estudos":54},"scm":{"mu":9.02421,"lb":8.33953,"ub":9.7089,"k":302,"estudos":85},"uhpc":{"mu":7.32251,"lb":4.20395,"ub":10.4411,"k":14,"estudos":7}}},"s|portland|sem|ci":{"k":294,"estudos":78,"global":{"mu":9.39762,"lb":8.46488,"ub":10.3304,"pi_lb":2.10961,"pi_ub":16.6856,"i2":98.7696},"familias":{"concreto_armado":{"mu":16.2069,"lb":12.2208,"ub":20.1929,"k":9,"estudos":5},"opc":{"mu":9.71408,"lb":8.62333,"ub":10.8048,"k":98,"estudos":48},"reciclado":{"mu":10.6857,"lb":9.34011,"ub":12.0313,"k":50,"estudos":14},"scm":{"mu":7.47892,"lb":6.10407,"ub":8.85378,"k":112,"estudos":25},"uhpc":{"mu":7.69299,"lb":5.86409,"ub":9.52189,"k":25,"estudos":9}}},"ps|todos|com|ci":{"k":1498,"estudos":398,"global":{"mu":10.0244,"lb":9.46478,"ub":10.584,"pi_lb":0.176697,"pi_ub":19.872,"i2":99.9387},"familias":{"biobase":{"mu":-3.776,"lb":-19.5881,"ub":12.0361,"k":1,"estudos":1},"concreto_armado":{"mu":15.5582,"lb":13.8025,"ub":17.3139,"k":104,"estudos":43},"geopolimero":{"mu":4.53958,"lb":3.35231,"ub":5.72685,"k":218,"estudos":57},"ligantes":{"mu":10.6342,"lb":7.76,"ub":13.5084,"k":22,"estudos":10},"opc":{"mu":10.7536,"lb":10.0946,"ub":11.4127,"k":504,"estudos":250},"reciclado":{"mu":10.9434,"lb":10.028,"ub":11.8588,"k":191,"estudos":73},"scm":{"mu":9.20757,"lb":8.45197,"ub":9.96318,"k":419,"estudos":113},"uhpc":{"mu":7.96248,"lb":5.98688,"ub":9.93809,"k":39,"estudos":16}}},"p|todos|com|ci":{"k":1158,"estudos":311,"global":{"mu":10.383,"lb":9.7125,"ub":11.0535,"pi_lb":-0.09098,"pi_ub":20.8569,"i2":99.9569},"familias":{"concreto_armado":{"mu":15.6115,"lb":13.6407,"ub":17.5823,"k":95,"estudos":38},"geopolimero":{"mu":4.03992,"lb":2.64933,"ub":5.43051,"k":182,"estudos":46},"ligantes":{"mu":11.2072,"lb":7.906,"ub":14.5084,"k":17,"estudos":9},"opc":{"mu":11.1621,"lb":10.3738,"ub":11.9505,"k":406,"estudos":202},"reciclado":{"mu":11.1324,"lb":10.0062,"ub":12.2586,"k":138,"estudos":58},"scm":{"mu":9.64625,"lb":8.75954,"ub":10.533,"k":306,"estudos":87},"uhpc":{"mu":7.37932,"lb":3.40647,"ub":11.3522,"k":14,"estudos":7}}},"s|todos|com|ci":{"k":340,"estudos":87,"global":{"mu":8.65498,"lb":7.82312,"ub":9.48683,"pi_lb":1.93455,"pi_ub":15.3754,"i2":98.4256},"familias":{"biobase":{"mu":-3.776,"lb":-15.487,"ub":7.93496,"k":1,"estudos":1},"concreto_armado":{"mu":15.9105,"lb":11.6852,"ub":20.1358,"k":9,"estudos":5},"geopolimero":{"mu":6.10992,"lb":4.21095,"ub":8.00889,"k":36,"estudos":11},"ligantes":{"mu":7.33272,"lb":2.21849,"ub":12.447,"k":5,"estudos":1},"opc":{"mu":9.43692,"lb":8.35449,"ub":10.5193,"k":98,"estudos":48},"reciclado":{"mu":10.1086,"lb":8.81347,"ub":11.4038,"k":53,"estudos":15},"scm":{"mu":7.52793,"lb":6.21312,"ub":8.84274,"k":113,"estudos":26},"uhpc":{"mu":7.57732,"lb":5.80459,"ub":9.35004,"k":25,"estudos":9}}},"ps|portland|com|ci":{"k":1256,"estudos":359,"global":{"mu":10.3037,"lb":9.82007,"ub":10.7874,"pi_lb":2.38624,"pi_ub":18.2212,"i2":99.8832},"familias":{"concreto_armado":{"mu":15.5853,"lb":14.1693,"ub":17.0012,"k":103,"estudos":42},"opc":{"mu":10.1769,"lb":9.6474,"ub":10.7065,"k":504,"estudos":250},"reciclado":{"mu":10.4623,"lb":9.72635,"ub":11.1983,"k":191,"estudos":73},"scm":{"mu":8.59696,"lb":7.98771,"ub":9.20622,"k":419,"estudos":113},"uhpc":{"mu":7.74509,"lb":6.11217,"ub":9.37801,"k":39,"estudos":16}}},"p|portland|com|ci":{"k":958,"estudos":280,"global":{"mu":10.6388,"lb":10.0824,"ub":11.1953,"pi_lb":2.58676,"pi_ub":18.6909,"i2":99.9099},"familias":{"concreto_armado":{"mu":15.6149,"lb":14.0839,"ub":17.1459,"k":94,"estudos":37},"opc":{"mu":10.4547,"lb":9.84872,"ub":11.0608,"k":406,"estudos":202},"reciclado":{"mu":10.5184,"lb":9.64735,"ub":11.3895,"k":138,"estudos":58},"scm":{"mu":8.88531,"lb":8.19999,"ub":9.57063,"k":306,"estudos":87},"uhpc":{"mu":7.30266,"lb":4.12879,"ub":10.4765,"k":14,"estudos":7}}},"s|portland|com|ci":{"k":298,"estudos":79,"global":{"mu":9.11713,"lb":8.20905,"ub":10.0252,"pi_lb":2.15314,"pi_ub":16.0811,"i2":98.634},"familias":{"concreto_armado":{"mu":15.999,"lb":11.8235,"ub":20.1744,"k":9,"estudos":5},"opc":{"mu":9.4415,"lb":8.33926,"ub":10.5437,"k":98,"estudos":48},"reciclado":{"mu":10.0947,"lb":8.76992,"ub":11.4196,"k":53,"estudos":15},"scm":{"mu":7.4929,"lb":6.13245,"ub":8.85335,"k":113,"estudos":26},"uhpc":{"mu":7.50298,"lb":5.68228,"ub":9.32368,"k":25,"estudos":9}}},"ps|todos|sem|cit":{"k":1449,"estudos":388,"global":{"mu":0.191197,"lb":0.179313,"ub":0.203081,"pi_lb":-0.00964021,"pi_ub":0.392034,"i2":99.9277},"familias":{"biobase":{"mu":0.09216,"lb":-0.292993,"ub":0.477313,"k":1,"estudos":1},"concreto_armado":{"mu":0.244543,"lb":0.203143,"ub":0.285944,"k":91,"estudos":39},"geopolimero":{"mu":0.099457,"lb":0.0745709,"ub":0.124343,"k":202,"estudos":56},"ligantes":{"mu":0.217318,"lb":0.156921,"ub":0.277714,"k":22,"estudos":10},"opc":{"mu":0.210614,"lb":0.196331,"ub":0.224898,"k":499,"estudos":245},"reciclado":{"mu":0.218907,"lb":0.199205,"ub":0.238608,"k":181,"estudos":68},"scm":{"mu":0.179186,"lb":0.162922,"ub":0.195451,"k":414,"estudos":110},"uhpc":{"mu":0.15258,"lb":0.113042,"ub":0.192118,"k":39,"estudos":16}}},"p|todos|sem|cit":{"k":1113,"estudos":302,"global":{"mu":0.19576,"lb":0.181591,"ub":0.209929,"pi_lb":-0.0157952,"pi_ub":0.407315,"i2":99.9483},"familias":{"concreto_armado":{"mu":0.24177,"lb":0.195479,"ub":0.288062,"k":82,"estudos":34},"geopolimero":{"mu":0.0930071,"lb":0.0639391,"ub":0.122075,"k":166,"estudos":45},"ligantes":{"mu":0.232225,"lb":0.162828,"ub":0.301623,"k":17,"estudos":9},"opc":{"mu":0.217185,"lb":0.200204,"ub":0.234165,"k":401,"estudos":197},"reciclado":{"mu":0.218618,"lb":0.194353,"ub":0.242884,"k":131,"estudos":54},"scm":{"mu":0.185865,"lb":0.166826,"ub":0.204904,"k":302,"estudos":85},"uhpc":{"mu":0.137201,"lb":0.0651331,"ub":0.209269,"k":14,"estudos":7}}},"s|todos|sem|cit":{"k":336,"estudos":86,"global":{"mu":0.176083,"lb":0.157245,"ub":0.194921,"pi_lb":0.0227005,"pi_ub":0.329466,"i2":98.7998},"familias":{"biobase":{"mu":0.09216,"lb":-0.140219,"ub":0.324539,"k":1,"estudos":1},"concreto_armado":{"mu":0.270012,"lb":0.180151,"ub":0.359873,"k":9,"estudos":5},"geopolimero":{"mu":0.121072,"lb":0.0780784,"ub":0.164065,"k":36,"estudos":11},"ligantes":{"mu":0.142613,"lb":0.0273215,"ub":0.257904,"k":5,"estudos":1},"opc":{"mu":0.189121,"lb":0.164946,"ub":0.213295,"k":98,"estudos":48},"reciclado":{"mu":0.217105,"lb":0.188149,"ub":0.246061,"k":50,"estudos":14},"scm":{"mu":0.154464,"lb":0.124873,"ub":0.184055,"k":112,"estudos":25},"uhpc":{"mu":0.157401,"lb":0.117961,"ub":0.196842,"k":25,"estudos":9}}},"ps|portland|sem|cit":{"k":1224,"estudos":350,"global":{"mu":0.194752,"lb":0.184143,"ub":0.205361,"pi_lb":0.0292227,"pi_ub":0.360282,"i2":99.8788},"familias":{"concreto_armado":{"mu":0.242787,"lb":0.207347,"ub":0.278226,"k":91,"estudos":39},"opc":{"mu":0.200807,"lb":0.188631,"ub":0.212982,"k":499,"estudos":245},"reciclado":{"mu":0.210625,"lb":0.193895,"ub":0.227355,"k":181,"estudos":68},"scm":{"mu":0.166882,"lb":0.152986,"ub":0.180779,"k":414,"estudos":110},"uhpc":{"mu":0.148198,"lb":0.113379,"ub":0.183018,"k":39,"estudos":16}}},"p|portland|sem|cit":{"k":930,"estudos":272,"global":{"mu":0.198217,"lb":0.186218,"ub":0.210216,"pi_lb":0.0337336,"pi_ub":0.3627,"i2":99.9026},"familias":{"concreto_armado":{"mu":0.239674,"lb":0.201621,"ub":0.277728,"k":82,"estudos":34},"opc":{"mu":0.205095,"lb":0.191307,"ub":0.218884,"k":401,"estudos":197},"reciclado":{"mu":0.207863,"lb":0.188086,"ub":0.227639,"k":131,"estudos":54},"scm":{"mu":0.170473,"lb":0.154951,"ub":0.185996,"k":302,"estudos":85},"uhpc":{"mu":0.134991,"lb":0.0735754,"ub":0.196407,"k":14,"estudos":7}}},"s|portland|sem|cit":{"k":294,"estudos":78,"global":{"mu":0.18416,"lb":0.163278,"ub":0.205042,"pi_lb":0.023181,"pi_ub":0.34514,"i2":98.9865},"familias":{"concreto_armado":{"mu":0.271242,"lb":0.179169,"ub":0.363314,"k":9,"estudos":5},"opc":{"mu":0.188208,"lb":0.163093,"ub":0.213323,"k":98,"estudos":48},"reciclado":{"mu":0.216872,"lb":0.186818,"ub":0.246926,"k":50,"estudos":14},"scm":{"mu":0.153222,"lb":0.121949,"ub":0.184495,"k":112,"estudos":25},"uhpc":{"mu":0.156333,"lb":0.115243,"ub":0.197423,"k":25,"estudos":9}}},"ps|todos|com|cit":{"k":1498,"estudos":398,"global":{"mu":0.188111,"lb":0.176323,"ub":0.199899,"pi_lb":-0.014127,"pi_ub":0.390349,"i2":99.9318},"familias":{"biobase":{"mu":-0.07552,"lb":-0.468754,"ub":0.317714,"k":1,"estudos":1},"concreto_armado":{"mu":0.250971,"lb":0.211956,"ub":0.289986,"k":104,"estudos":43},"geopolimero":{"mu":0.0830706,"lb":0.0578782,"ub":0.108263,"k":218,"estudos":57},"ligantes":{"mu":0.209426,"lb":0.14819,"ub":0.270663,"k":22,"estudos":10},"opc":{"mu":0.209799,"lb":0.195447,"ub":0.22415,"k":504,"estudos":250},"reciclado":{"mu":0.211822,"lb":0.19215,"ub":0.231494,"k":191,"estudos":73},"scm":{"mu":0.178137,"lb":0.161861,"ub":0.194413,"k":419,"estudos":113},"uhpc":{"mu":0.149873,"lb":0.10901,"ub":0.190736,"k":39,"estudos":16}}},"p|todos|com|cit":{"k":1158,"estudos":311,"global":{"mu":0.193043,"lb":0.178952,"ub":0.207134,"pi_lb":-0.0214626,"pi_ub":0.407549,"i2":99.9517},"familias":{"concreto_armado":{"mu":0.251953,"lb":0.208507,"ub":0.295399,"k":95,"estudos":38},"geopolimero":{"mu":0.0715178,"lb":0.042095,"ub":0.100941,"k":182,"estudos":46},"ligantes":{"mu":0.221871,"lb":0.151254,"ub":0.292487,"k":17,"estudos":9},"opc":{"mu":0.217023,"lb":0.199922,"ub":0.234124,"k":406,"estudos":202},"reciclado":{"mu":0.21327,"lb":0.189032,"ub":0.237507,"k":138,"estudos":58},"scm":{"mu":0.184803,"lb":0.165712,"ub":0.203895,"k":306,"estudos":87},"uhpc":{"mu":0.133764,"lb":0.0573856,"ub":0.210143,"k":14,"estudos":7}}},"s|todos|com|cit":{"k":340,"estudos":87,"global":{"mu":0.170397,"lb":0.152483,"ub":0.188311,"pi_lb":0.0261777,"pi_ub":0.314617,"i2":98.6275},"familias":{"biobase":{"mu":-0.07552,"lb":-0.312661,"ub":0.161621,"k":1,"estudos":1},"concreto_armado":{"mu":0.265127,"lb":0.175405,"ub":0.354849,"k":9,"estudos":5},"geopolimero":{"mu":0.121263,"lb":0.0792624,"ub":0.163263,"k":36,"estudos":11},"ligantes":{"mu":0.141416,"lb":0.0284702,"ub":0.254362,"k":5,"estudos":1},"opc":{"mu":0.183661,"lb":0.159977,"ub":0.207344,"k":98,"estudos":48},"reciclado":{"mu":0.204669,"lb":0.176749,"ub":0.232589,"k":53,"estudos":15},"scm":{"mu":0.154584,"lb":0.125906,"ub":0.183261,"k":113,"estudos":26},"uhpc":{"mu":0.151514,"lb":0.112837,"ub":0.19019,"k":25,"estudos":9}}},"ps|portland|com|cit":{"k":1256,"estudos":359,"global":{"mu":0.191522,"lb":0.181173,"ub":0.201871,"pi_lb":0.0288837,"pi_ub":0.354161,"i2":99.8727},"familias":{"concreto_armado":{"mu":0.245456,"lb":0.212506,"ub":0.278407,"k":103,"estudos":42},"opc":{"mu":0.197048,"lb":0.185083,"ub":0.209013,"k":504,"estudos":250},"reciclado":{"mu":0.201492,"lb":0.185168,"ub":0.217817,"k":191,"estudos":73},"scm":{"mu":0.164728,"lb":0.151142,"ub":0.178313,"k":419,"estudos":113},"uhpc":{"mu":0.145452,"lb":0.110661,"ub":0.180243,"k":39,"estudos":16}}},"p|portland|com|cit":{"k":958,"estudos":280,"global":{"mu":0.19548,"lb":0.183694,"ub":0.207266,"pi_lb":0.0319236,"pi_ub":0.359037,"i2":99.8998},"familias":{"concreto_armado":{"mu":0.244785,"lb":0.209538,"ub":0.280031,"k":94,"estudos":37},"opc":{"mu":0.201418,"lb":0.187826,"ub":0.215011,"k":406,"estudos":202},"reciclado":{"mu":0.199763,"lb":0.180429,"ub":0.219096,"k":138,"estudos":58},"scm":{"mu":0.167851,"lb":0.152618,"ub":0.183083,"k":306,"estudos":87},"uhpc":{"mu":0.134118,"lb":0.0724292,"ub":0.195808,"k":14,"estudos":7}}},"s|portland|com|cit":{"k":298,"estudos":79,"global":{"mu":0.179084,"lb":0.159363,"ub":0.198805,"pi_lb":0.0284578,"pi_ub":0.32971,"i2":98.8278},"familias":{"concreto_armado":{"mu":0.267723,"lb":0.177817,"ub":0.35763,"k":9,"estudos":5},"opc":{"mu":0.183068,"lb":0.158602,"ub":0.207533,"k":98,"estudos":48},"reciclado":{"mu":0.204383,"lb":0.17548,"ub":0.233285,"k":53,"estudos":15},"scm":{"mu":0.15366,"lb":0.123512,"ub":0.183809,"k":113,"estudos":26},"uhpc":{"mu":0.150386,"lb":0.110192,"ub":0.19058,"k":25,"estudos":9}}},"ps|todos|sem|citf":{"k":1449,"estudos":388,"global":{"mu":0.171677,"lb":0.159837,"ub":0.183518,"pi_lb":-0.0333976,"pi_ub":0.376752,"i2":99.9551},"familias":{"biobase":{"mu":0.0710234,"lb":-0.244934,"ub":0.386981,"k":1,"estudos":1},"concreto_armado":{"mu":0.19275,"lb":0.155843,"ub":0.229657,"k":91,"estudos":39},"geopolimero":{"mu":0.120391,"lb":0.098189,"ub":0.142594,"k":202,"estudos":56},"ligantes":{"mu":0.303131,"lb":0.247831,"ub":0.358431,"k":22,"estudos":10},"opc":{"mu":0.178007,"lb":0.164846,"ub":0.191169,"k":499,"estudos":245},"reciclado":{"mu":0.212248,"lb":0.19497,"ub":0.229525,"k":181,"estudos":68},"scm":{"mu":0.158321,"lb":0.143687,"ub":0.172955,"k":414,"estudos":110},"uhpc":{"mu":0.0856423,"lb":0.0538241,"ub":0.11746,"k":39,"estudos":16}}},"p|todos|sem|citf":{"k":1113,"estudos":302,"global":{"mu":0.179299,"lb":0.164823,"ub":0.193774,"pi_lb":-0.0431509,"pi_ub":0.401748,"i2":99.9679},"familias":{"concreto_armado":{"mu":0.192618,"lb":0.149779,"ub":0.235458,"k":82,"estudos":34},"geopolimero":{"mu":0.113624,"lb":0.0868703,"ub":0.140377,"k":166,"estudos":45},"ligantes":{"mu":0.309858,"lb":0.24518,"ub":0.374537,"k":17,"estudos":9},"opc":{"mu":0.188152,"lb":0.171888,"ub":0.204416,"k":401,"estudos":197},"reciclado":{"mu":0.217356,"lb":0.195846,"ub":0.238867,"k":131,"estudos":54},"scm":{"mu":0.168923,"lb":0.151206,"ub":0.186641,"k":302,"estudos":85},"uhpc":{"mu":0.0519428,"lb":-0.0109002,"ub":0.114786,"k":14,"estudos":7}}},"s|todos|sem|citf":{"k":336,"estudos":86,"global":{"mu":0.145581,"lb":0.128746,"ub":0.162417,"pi_lb":0.00625587,"pi_ub":0.284907,"i2":99.6532},"familias":{"biobase":{"mu":0.0710234,"lb":-0.111545,"ub":0.253591,"k":1,"estudos":1},"concreto_armado":{"mu":0.200207,"lb":0.129296,"ub":0.271117,"k":9,"estudos":5},"geopolimero":{"mu":0.132862,"lb":0.102506,"ub":0.163218,"k":36,"estudos":11},"ligantes":{"mu":0.266332,"lb":0.16869,"ub":0.363974,"k":5,"estudos":1},"opc":{"mu":0.150115,"lb":0.131087,"ub":0.169143,"k":98,"estudos":48},"reciclado":{"mu":0.197154,"lb":0.174556,"ub":0.219752,"k":50,"estudos":14},"scm":{"mu":0.122932,"lb":0.100219,"ub":0.145645,"k":112,"estudos":25},"uhpc":{"mu":0.0787346,"lb":0.0520569,"ub":0.105412,"k":25,"estudos":9}}},"ps|portland|sem|citf":{"k":1224,"estudos":350,"global":{"mu":0.165549,"lb":0.15754,"ub":0.173558,"pi_lb":0.0321959,"pi_ub":0.298902,"i2":99.8986},"familias":{"concreto_armado":{"mu":0.195875,"lb":0.172568,"ub":0.219182,"k":91,"estudos":39},"opc":{"mu":0.167443,"lb":0.158966,"ub":0.17592,"k":499,"estudos":245},"reciclado":{"mu":0.201258,"lb":0.189356,"ub":0.213161,"k":181,"estudos":68},"scm":{"mu":0.145489,"lb":0.135699,"ub":0.15528,"k":414,"estudos":110},"uhpc":{"mu":0.0673037,"lb":0.0431388,"ub":0.0914687,"k":39,"estudos":16}}},"p|portland|sem|citf":{"k":930,"estudos":272,"global":{"mu":0.171507,"lb":0.162751,"ub":0.180263,"pi_lb":0.0442264,"pi_ub":0.298787,"i2":99.9063},"familias":{"concreto_armado":{"mu":0.195776,"lb":0.170644,"ub":0.220909,"k":82,"estudos":34},"opc":{"mu":0.173113,"lb":0.163461,"ub":0.182766,"k":401,"estudos":197},"reciclado":{"mu":0.203161,"lb":0.189169,"ub":0.217153,"k":131,"estudos":54},"scm":{"mu":0.151858,"lb":0.140883,"ub":0.162833,"k":302,"estudos":85},"uhpc":{"mu":0.0373154,"lb":-0.00900872,"ub":0.0836394,"k":14,"estudos":7}}},"s|portland|sem|citf":{"k":294,"estudos":78,"global":{"mu":0.145606,"lb":0.128104,"ub":0.163109,"pi_lb":0.00460793,"pi_ub":0.286605,"i2":99.7004},"familias":{"concreto_armado":{"mu":0.201796,"lb":0.135784,"ub":0.267808,"k":9,"estudos":5},"opc":{"mu":0.151611,"lb":0.133562,"ub":0.169661,"k":98,"estudos":48},"reciclado":{"mu":0.195707,"lb":0.173909,"ub":0.217505,"k":50,"estudos":14},"scm":{"mu":0.121064,"lb":0.0988986,"ub":0.14323,"k":112,"estudos":25},"uhpc":{"mu":0.0738214,"lb":0.0468633,"ub":0.10078,"k":25,"estudos":9}}},"ps|todos|com|citf":{"k":1498,"estudos":398,"global":{"mu":0.168704,"lb":0.156824,"ub":0.180584,"pi_lb":-0.0397341,"pi_ub":0.377142,"i2":99.9567},"familias":{"biobase":{"mu":-0.0581998,"lb":-0.387427,"ub":0.271027,"k":1,"estudos":1},"concreto_armado":{"mu":0.196507,"lb":0.160903,"ub":0.232112,"k":104,"estudos":43},"geopolimero":{"mu":0.097965,"lb":0.0744767,"ub":0.121453,"k":218,"estudos":57},"ligantes":{"mu":0.293648,"lb":0.236048,"ub":0.351248,"k":22,"estudos":10},"opc":{"mu":0.178903,"lb":0.165318,"ub":0.192487,"k":504,"estudos":250},"reciclado":{"mu":0.207198,"lb":0.189391,"ub":0.225005,"k":191,"estudos":73},"scm":{"mu":0.158252,"lb":0.143138,"ub":0.173366,"k":419,"estudos":113},"uhpc":{"mu":0.0809408,"lb":0.0457154,"ub":0.116166,"k":39,"estudos":16}}},"p|todos|com|citf":{"k":1158,"estudos":311,"global":{"mu":0.176111,"lb":0.161568,"ub":0.190653,"pi_lb":-0.0509824,"pi_ub":0.403204,"i2":99.9693},"familias":{"concreto_armado":{"mu":0.199208,"lb":0.158207,"ub":0.240209,"k":95,"estudos":38},"geopolimero":{"mu":0.0837814,"lb":0.0557557,"ub":0.111807,"k":182,"estudos":46},"ligantes":{"mu":0.298656,"lb":0.231051,"ub":0.366261,"k":17,"estudos":9},"opc":{"mu":0.189474,"lb":0.172676,"ub":0.206273,"k":406,"estudos":202},"reciclado":{"mu":0.21344,"lb":0.191256,"ub":0.235624,"k":138,"estudos":58},"scm":{"mu":0.168582,"lb":0.150293,"ub":0.186872,"k":306,"estudos":87},"uhpc":{"mu":0.0431167,"lb":-0.0261417,"ub":0.112375,"k":14,"estudos":7}}},"s|todos|com|citf":{"k":340,"estudos":87,"global":{"mu":0.141822,"lb":0.125337,"ub":0.158308,"pi_lb":0.00729579,"pi_ub":0.276349,"i2":99.6226},"familias":{"biobase":{"mu":-0.0581998,"lb":-0.254893,"ub":0.138493,"k":1,"estudos":1},"concreto_armado":{"mu":0.198025,"lb":0.124126,"ub":0.271925,"k":9,"estudos":5},"geopolimero":{"mu":0.135869,"lb":0.103277,"ub":0.168461,"k":36,"estudos":11},"ligantes":{"mu":0.264498,"lb":0.167963,"ub":0.361033,"k":5,"estudos":1},"opc":{"mu":0.145836,"lb":0.126716,"ub":0.164956,"k":98,"estudos":48},"reciclado":{"mu":0.186158,"lb":0.163891,"ub":0.208426,"k":53,"estudos":15},"scm":{"mu":0.124555,"lb":0.101458,"ub":0.147652,"k":113,"estudos":26},"uhpc":{"mu":0.0732294,"lb":0.0444742,"ub":0.101985,"k":25,"estudos":9}}},"ps|portland|com|citf":{"k":1256,"estudos":359,"global":{"mu":0.162912,"lb":0.154991,"ub":0.170833,"pi_lb":0.0309965,"pi_ub":0.294828,"i2":99.8946},"familias":{"concreto_armado":{"mu":0.195257,"lb":0.172849,"ub":0.217666,"k":103,"estudos":42},"opc":{"mu":0.16449,"lb":0.155953,"ub":0.173027,"k":504,"estudos":250},"reciclado":{"mu":0.193264,"lb":0.181436,"ub":0.205092,"k":191,"estudos":73},"scm":{"mu":0.143667,"lb":0.133875,"ub":0.153458,"k":419,"estudos":113},"uhpc":{"mu":0.066322,"lb":0.0410325,"ub":0.0916116,"k":39,"estudos":16}}},"p|portland|com|citf":{"k":958,"estudos":280,"global":{"mu":0.168844,"lb":0.160073,"ub":0.177615,"pi_lb":0.0402928,"pi_ub":0.297395,"i2":99.9063},"familias":{"concreto_armado":{"mu":0.195807,"lb":0.171764,"ub":0.21985,"k":94,"estudos":37},"opc":{"mu":0.170299,"lb":0.160574,"ub":0.180024,"k":406,"estudos":202},"reciclado":{"mu":0.195785,"lb":0.18186,"ub":0.20971,"k":138,"estudos":58},"scm":{"mu":0.149421,"lb":0.138439,"ub":0.160402,"k":306,"estudos":87},"uhpc":{"mu":0.0369224,"lb":-0.010133,"ub":0.0839777,"k":14,"estudos":7}}},"s|portland|com|citf":{"k":298,"estudos":79,"global":{"mu":0.142186,"lb":0.125341,"ub":0.159032,"pi_lb":0.00902369,"pi_ub":0.275349,"i2":99.6586},"familias":{"concreto_armado":{"mu":0.199757,"lb":0.131942,"ub":0.267572,"k":9,"estudos":5},"opc":{"mu":0.147074,"lb":0.128891,"ub":0.165257,"k":98,"estudos":48},"reciclado":{"mu":0.184828,"lb":0.163303,"ub":0.206353,"k":53,"estudos":15},"scm":{"mu":0.123675,"lb":0.101292,"ub":0.146058,"k":113,"estudos":26},"uhpc":{"mu":0.0700362,"lb":0.0411825,"ub":0.0988899,"k":25,"estudos":9}}},"ps|todos|sem|citm":{"k":1449,"estudos":388,"global":{"mu":0.109667,"lb":0.102935,"ub":0.1164,"pi_lb":-0.00901048,"pi_ub":0.228345,"i2":99.9344},"familias":{"biobase":{"mu":0.0420937,"lb":-0.13109,"ub":0.215277,"k":1,"estudos":1},"concreto_armado":{"mu":0.0917299,"lb":0.0709337,"ub":0.112526,"k":91,"estudos":39},"geopolimero":{"mu":0.0490548,"lb":0.0361328,"ub":0.0619767,"k":202,"estudos":56},"ligantes":{"mu":0.109953,"lb":0.0780618,"ub":0.141844,"k":22,"estudos":10},"opc":{"mu":0.109026,"lb":0.101658,"ub":0.116394,"k":499,"estudos":245},"reciclado":{"mu":0.194769,"lb":0.18401,"ub":0.205528,"k":181,"estudos":68},"scm":{"mu":0.114654,"lb":0.106099,"ub":0.123208,"k":414,"estudos":110},"uhpc":{"mu":0.0511163,"lb":0.0312051,"ub":0.0710274,"k":39,"estudos":16}}},"p|todos|sem|citm":{"k":1113,"estudos":302,"global":{"mu":0.113322,"lb":0.105617,"ub":0.121028,"pi_lb":-0.00571584,"pi_ub":0.23236,"i2":99.945},"familias":{"concreto_armado":{"mu":0.0914147,"lb":0.0687638,"ub":0.114066,"k":82,"estudos":34},"geopolimero":{"mu":0.0453843,"lb":0.030421,"ub":0.0603475,"k":166,"estudos":45},"ligantes":{"mu":0.116705,"lb":0.0815658,"ub":0.151844,"k":17,"estudos":9},"opc":{"mu":0.115023,"lb":0.106514,"ub":0.123532,"k":401,"estudos":197},"reciclado":{"mu":0.197549,"lb":0.184677,"ub":0.210422,"k":131,"estudos":54},"scm":{"mu":0.121569,"lb":0.111828,"ub":0.131311,"k":302,"estudos":85},"uhpc":{"mu":0.0267574,"lb":-0.00987692,"ub":0.0633917,"k":14,"estudos":7}}},"s|todos|sem|citm":{"k":336,"estudos":86,"global":{"mu":0.0976009,"lb":0.0845267,"ub":0.110675,"pi_lb":-0.0142123,"pi_ub":0.209414,"i2":99.7553},"familias":{"biobase":{"mu":0.0420937,"lb":-0.120002,"ub":0.204189,"k":1,"estudos":1},"concreto_armado":{"mu":0.0958898,"lb":0.0360288,"ub":0.155751,"k":9,"estudos":5},"geopolimero":{"mu":0.0565016,"lb":0.0331965,"ub":0.0798067,"k":36,"estudos":11},"ligantes":{"mu":0.0642134,"lb":-0.00874957,"ub":0.137176,"k":5,"estudos":1},"opc":{"mu":0.0928578,"lb":0.0782039,"ub":0.107512,"k":98,"estudos":48},"reciclado":{"mu":0.18618,"lb":0.168037,"ub":0.204323,"k":50,"estudos":14},"scm":{"mu":0.0920055,"lb":0.0748245,"ub":0.109186,"k":112,"estudos":25},"uhpc":{"mu":0.0540764,"lb":0.0326425,"ub":0.0755103,"k":25,"estudos":9}}},"ps|portland|sem|citm":{"k":1224,"estudos":350,"global":{"mu":0.114765,"lb":0.108267,"ub":0.121263,"pi_lb":0.00806482,"pi_ub":0.221465,"i2":99.9106},"familias":{"concreto_armado":{"mu":0.0914832,"lb":0.0728729,"ub":0.110093,"k":91,"estudos":39},"opc":{"mu":0.1047,"lb":0.0980776,"ub":0.111322,"k":499,"estudos":245},"reciclado":{"mu":0.190554,"lb":0.181007,"ub":0.2001,"k":181,"estudos":68},"scm":{"mu":0.109216,"lb":0.101545,"ub":0.116887,"k":414,"estudos":110},"uhpc":{"mu":0.0495933,"lb":0.0311604,"ub":0.0680262,"k":39,"estudos":16}}},"p|portland|sem|citm":{"k":930,"estudos":272,"global":{"mu":0.118335,"lb":0.111228,"ub":0.125442,"pi_lb":0.0173373,"pi_ub":0.219332,"i2":99.9143},"familias":{"concreto_armado":{"mu":0.0911584,"lb":0.0716763,"ub":0.110641,"k":82,"estudos":34},"opc":{"mu":0.109816,"lb":0.102494,"ub":0.117138,"k":401,"estudos":197},"reciclado":{"mu":0.191717,"lb":0.180752,"ub":0.202683,"k":131,"estudos":54},"scm":{"mu":0.114449,"lb":0.106103,"ub":0.122795,"k":302,"estudos":85},"uhpc":{"mu":0.0235742,"lb":-0.0102534,"ub":0.0574018,"k":14,"estudos":7}}},"s|portland|sem|citm":{"k":294,"estudos":78,"global":{"mu":0.103431,"lb":0.0891233,"ub":0.117739,"pi_lb":-0.0123582,"pi_ub":0.21922,"i2":99.7935},"familias":{"concreto_armado":{"mu":0.0958145,"lb":0.0342549,"ub":0.157374,"k":9,"estudos":5},"opc":{"mu":0.0925826,"lb":0.0773382,"ub":0.107827,"k":98,"estudos":48},"reciclado":{"mu":0.186305,"lb":0.167388,"ub":0.205222,"k":50,"estudos":14},"scm":{"mu":0.0918884,"lb":0.0735667,"ub":0.11021,"k":112,"estudos":25},"uhpc":{"mu":0.0539353,"lb":0.0311205,"ub":0.0767501,"k":25,"estudos":9}}},"ps|todos|com|citm":{"k":1498,"estudos":398,"global":{"mu":0.107621,"lb":0.100975,"ub":0.114268,"pi_lb":-0.0102272,"pi_ub":0.22547,"i2":99.9379},"familias":{"biobase":{"mu":-0.0344935,"lb":-0.211595,"ub":0.142608,"k":1,"estudos":1},"concreto_armado":{"mu":0.0929693,"lb":0.0733547,"ub":0.112584,"k":104,"estudos":43},"geopolimero":{"mu":0.0406261,"lb":0.0273671,"ub":0.0538852,"k":218,"estudos":57},"ligantes":{"mu":0.105763,"lb":0.0733294,"ub":0.138197,"k":22,"estudos":10},"opc":{"mu":0.108281,"lb":0.100823,"ub":0.115738,"k":504,"estudos":250},"reciclado":{"mu":0.188561,"lb":0.177838,"ub":0.199285,"k":191,"estudos":73},"scm":{"mu":0.114119,"lb":0.105514,"ub":0.122724,"k":419,"estudos":113},"uhpc":{"mu":0.0509237,"lb":0.0294119,"ub":0.0724355,"k":39,"estudos":16}}},"p|todos|com|citm":{"k":1158,"estudos":311,"global":{"mu":0.110977,"lb":0.103324,"ub":0.118631,"pi_lb":-0.00855804,"pi_ub":0.230513,"i2":99.9493},"familias":{"concreto_armado":{"mu":0.0934893,"lb":0.0722644,"ub":0.114714,"k":95,"estudos":38},"geopolimero":{"mu":0.034468,"lb":0.0193389,"ub":0.0495971,"k":182,"estudos":46},"ligantes":{"mu":0.111319,"lb":0.0755168,"ub":0.147121,"k":17,"estudos":9},"opc":{"mu":0.114593,"lb":0.105983,"ub":0.123203,"k":406,"estudos":202},"reciclado":{"mu":0.191845,"lb":0.179036,"ub":0.204655,"k":138,"estudos":58},"scm":{"mu":0.120503,"lb":0.110742,"ub":0.130265,"k":306,"estudos":87},"uhpc":{"mu":0.0248578,"lb":-0.0133362,"ub":0.0630518,"k":14,"estudos":7}}},"s|todos|com|citm":{"k":340,"estudos":87,"global":{"mu":0.0958969,"lb":0.0832999,"ub":0.108494,"pi_lb":-0.0116274,"pi_ub":0.203421,"i2":99.7318},"familias":{"biobase":{"mu":-0.0344935,"lb":-0.192135,"ub":0.123148,"k":1,"estudos":1},"concreto_armado":{"mu":0.0956355,"lb":0.036317,"ub":0.154954,"k":9,"estudos":5},"geopolimero":{"mu":0.0559349,"lb":0.030758,"ub":0.0811117,"k":36,"estudos":11},"ligantes":{"mu":0.0634757,"lb":-0.00936495,"ub":0.136316,"k":5,"estudos":1},"opc":{"mu":0.0908356,"lb":0.075955,"ub":0.105716,"k":98,"estudos":48},"reciclado":{"mu":0.177773,"lb":0.159751,"ub":0.195795,"k":53,"estudos":15},"scm":{"mu":0.0942291,"lb":0.0764486,"ub":0.11201,"k":113,"estudos":26},"uhpc":{"mu":0.0520395,"lb":0.0285,"ub":0.075579,"k":25,"estudos":9}}},"ps|portland|com|citm":{"k":1256,"estudos":359,"global":{"mu":0.113144,"lb":0.106785,"ub":0.119504,"pi_lb":0.00846656,"pi_ub":0.217822,"i2":99.9059},"familias":{"concreto_armado":{"mu":0.0925689,"lb":0.0750989,"ub":0.110039,"k":103,"estudos":42},"opc":{"mu":0.102826,"lb":0.0961926,"ub":0.109459,"k":504,"estudos":250},"reciclado":{"mu":0.183659,"lb":0.174234,"ub":0.193083,"k":191,"estudos":73},"scm":{"mu":0.108145,"lb":0.100515,"ub":0.115774,"k":419,"estudos":113},"uhpc":{"mu":0.0497428,"lb":0.0302266,"ub":0.0692591,"k":39,"estudos":16}}},"p|portland|com|citm":{"k":958,"estudos":280,"global":{"mu":0.116343,"lb":0.1093,"ub":0.123386,"pi_lb":0.0153842,"pi_ub":0.217302,"i2":99.9129},"familias":{"concreto_armado":{"mu":0.0926396,"lb":0.074448,"ub":0.110831,"k":94,"estudos":37},"opc":{"mu":0.107866,"lb":0.100525,"ub":0.115207,"k":406,"estudos":202},"reciclado":{"mu":0.184888,"lb":0.174061,"ub":0.195714,"k":138,"estudos":58},"scm":{"mu":0.112687,"lb":0.104397,"ub":0.120978,"k":306,"estudos":87},"uhpc":{"mu":0.0232748,"lb":-0.0110146,"ub":0.0575642,"k":14,"estudos":7}}},"s|portland|com|citm":{"k":298,"estudos":79,"global":{"mu":0.102232,"lb":0.0884955,"ub":0.115968,"pi_lb":-0.00860731,"pi_ub":0.213071,"i2":99.7713},"familias":{"concreto_armado":{"mu":0.0956888,"lb":0.0353857,"ub":0.155992,"k":9,"estudos":5},"opc":{"mu":0.0906877,"lb":0.0752501,"ub":0.106125,"k":98,"estudos":48},"reciclado":{"mu":0.177952,"lb":0.159191,"ub":0.196713,"k":53,"estudos":15},"scm":{"mu":0.0941734,"lb":0.0754228,"ub":0.112924,"k":113,"estudos":26},"uhpc":{"mu":0.0519903,"lb":0.0272586,"ub":0.076722,"k":25,"estudos":9}}},"ps|todos|sem|citn":{"k":1449,"estudos":388,"global":{"mu":0.193205,"lb":0.182756,"ub":0.203654,"pi_lb":0.0111776,"pi_ub":0.375232,"i2":99.9156},"familias":{"biobase":{"mu":0.09216,"lb":-0.195059,"ub":0.379379,"k":1,"estudos":1},"concreto_armado":{"mu":0.265364,"lb":0.230724,"ub":0.300004,"k":91,"estudos":39},"geopolimero":{"mu":0.107689,"lb":0.0855146,"ub":0.129863,"k":202,"estudos":56},"ligantes":{"mu":0.213532,"lb":0.160414,"ub":0.26665,"k":22,"estudos":10},"opc":{"mu":0.20417,"lb":0.191786,"ub":0.216555,"k":499,"estudos":245},"reciclado":{"mu":0.219156,"lb":0.201892,"ub":0.23642,"k":181,"estudos":68},"scm":{"mu":0.182099,"lb":0.167846,"ub":0.196352,"k":414,"estudos":110},"uhpc":{"mu":0.153982,"lb":0.11777,"ub":0.190193,"k":39,"estudos":16}}},"p|todos|sem|citn":{"k":1113,"estudos":302,"global":{"mu":0.199475,"lb":0.186937,"ub":0.212013,"pi_lb":0.00635363,"pi_ub":0.392596,"i2":99.9404},"familias":{"concreto_armado":{"mu":0.264434,"lb":0.225319,"ub":0.303549,"k":82,"estudos":34},"geopolimero":{"mu":0.103267,"lb":0.07732,"ub":0.129214,"k":166,"estudos":45},"ligantes":{"mu":0.225904,"lb":0.165117,"ub":0.286692,"k":17,"estudos":9},"opc":{"mu":0.211501,"lb":0.196686,"ub":0.226315,"k":401,"estudos":197},"reciclado":{"mu":0.221703,"lb":0.200517,"ub":0.242889,"k":131,"estudos":54},"scm":{"mu":0.190618,"lb":0.173906,"ub":0.20733,"k":302,"estudos":85},"uhpc":{"mu":0.142507,"lb":0.0717895,"ub":0.213225,"k":14,"estudos":7}}},"s|todos|sem|citn":{"k":336,"estudos":86,"global":{"mu":0.170763,"lb":0.15484,"ub":0.186685,"pi_lb":0.0392482,"pi_ub":0.302277,"i2":98.5084},"familias":{"biobase":{"mu":0.09216,"lb":-0.101942,"ub":0.286262,"k":1,"estudos":1},"concreto_armado":{"mu":0.274779,"lb":0.200548,"ub":0.349009,"k":9,"estudos":5},"geopolimero":{"mu":0.121315,"lb":0.0847122,"ub":0.157918,"k":36,"estudos":11},"ligantes":{"mu":0.148689,"lb":0.0500793,"ub":0.247298,"k":5,"estudos":1},"opc":{"mu":0.183007,"lb":0.162577,"ub":0.203437,"k":98,"estudos":48},"reciclado":{"mu":0.207649,"lb":0.182424,"ub":0.232875,"k":50,"estudos":14},"scm":{"mu":0.147904,"lb":0.122538,"ub":0.17327,"k":112,"estudos":25},"uhpc":{"mu":0.147797,"lb":0.113729,"ub":0.181865,"k":25,"estudos":9}}},"ps|portland|sem|citn":{"k":1224,"estudos":350,"global":{"mu":0.197381,"lb":0.188548,"ub":0.206214,"pi_lb":0.0527104,"pi_ub":0.342052,"i2":99.85},"familias":{"concreto_armado":{"mu":0.268157,"lb":0.240754,"ub":0.295559,"k":91,"estudos":39},"opc":{"mu":0.195865,"lb":0.185962,"ub":0.205769,"k":499,"estudos":245},"reciclado":{"mu":0.211836,"lb":0.197922,"ub":0.22575,"k":181,"estudos":68},"scm":{"mu":0.171381,"lb":0.159892,"ub":0.18287,"k":414,"estudos":110},"uhpc":{"mu":0.149204,"lb":0.118716,"ub":0.179692,"k":39,"estudos":16}}},"p|portland|sem|citn":{"k":930,"estudos":272,"global":{"mu":0.20286,"lb":0.192776,"ub":0.212943,"pi_lb":0.0577119,"pi_ub":0.348007,"i2":99.8816},"familias":{"concreto_armado":{"mu":0.267463,"lb":0.237734,"ub":0.297192,"k":82,"estudos":34},"opc":{"mu":0.200907,"lb":0.189596,"ub":0.212218,"k":401,"estudos":197},"reciclado":{"mu":0.212326,"lb":0.195944,"ub":0.228708,"k":131,"estudos":54},"scm":{"mu":0.177254,"lb":0.16438,"ub":0.190129,"k":302,"estudos":85},"uhpc":{"mu":0.138372,"lb":0.080326,"ub":0.196419,"k":14,"estudos":7}}},"s|portland|sem|citn":{"k":294,"estudos":78,"global":{"mu":0.178408,"lb":0.161054,"ub":0.195762,"pi_lb":0.0420956,"pi_ub":0.314721,"i2":98.7133},"familias":{"concreto_armado":{"mu":0.276028,"lb":0.201831,"ub":0.350224,"k":9,"estudos":5},"opc":{"mu":0.183171,"lb":0.162452,"ub":0.20389,"k":98,"estudos":48},"reciclado":{"mu":0.207847,"lb":0.182179,"ub":0.233515,"k":50,"estudos":14},"scm":{"mu":0.146953,"lb":0.120773,"ub":0.173134,"k":112,"estudos":25},"uhpc":{"mu":0.146444,"lb":0.111491,"ub":0.181398,"k":25,"estudos":9}}},"ps|todos|com|citn":{"k":1498,"estudos":398,"global":{"mu":0.189866,"lb":0.179328,"ub":0.200405,"pi_lb":0.00409609,"pi_ub":0.375637,"i2":99.9223},"familias":{"biobase":{"mu":-0.07552,"lb":-0.376398,"ub":0.225358,"k":1,"estudos":1},"concreto_armado":{"mu":0.265507,"lb":0.232079,"ub":0.298936,"k":104,"estudos":43},"geopolimero":{"mu":0.0907363,"lb":0.0679883,"ub":0.113484,"k":218,"estudos":57},"ligantes":{"mu":0.206737,"lb":0.152052,"ub":0.261422,"k":22,"estudos":10},"opc":{"mu":0.203535,"lb":0.190892,"ub":0.216178,"k":504,"estudos":250},"reciclado":{"mu":0.212826,"lb":0.195339,"ub":0.230314,"k":191,"estudos":73},"scm":{"mu":0.180887,"lb":0.166407,"ub":0.195367,"k":419,"estudos":113},"uhpc":{"mu":0.151602,"lb":0.113866,"ub":0.189338,"k":39,"estudos":16}}},"p|todos|com|citn":{"k":1158,"estudos":311,"global":{"mu":0.196355,"lb":0.183713,"ub":0.208997,"pi_lb":-0.00154656,"pi_ub":0.394257,"i2":99.9454},"familias":{"concreto_armado":{"mu":0.266649,"lb":0.229126,"ub":0.304172,"k":95,"estudos":38},"geopolimero":{"mu":0.0811079,"lb":0.0544863,"ub":0.10773,"k":182,"estudos":46},"ligantes":{"mu":0.217388,"lb":0.154646,"ub":0.28013,"k":17,"estudos":9},"opc":{"mu":0.211497,"lb":0.196369,"ub":0.226625,"k":406,"estudos":202},"reciclado":{"mu":0.216535,"lb":0.195073,"ub":0.237997,"k":138,"estudos":58},"scm":{"mu":0.189474,"lb":0.172481,"ub":0.206467,"k":306,"estudos":87},"uhpc":{"mu":0.139647,"lb":0.064511,"ub":0.214783,"k":14,"estudos":7}}},"s|todos|com|citn":{"k":340,"estudos":87,"global":{"mu":0.165046,"lb":0.149453,"ub":0.18064,"pi_lb":0.0386375,"pi_ub":0.291455,"i2":98.3659},"familias":{"biobase":{"mu":-0.07552,"lb":-0.290848,"ub":0.139808,"k":1,"estudos":1},"concreto_armado":{"mu":0.270827,"lb":0.191588,"ub":0.350065,"k":9,"estudos":5},"geopolimero":{"mu":0.120675,"lb":0.08427,"ub":0.157079,"k":36,"estudos":11},"ligantes":{"mu":0.145937,"lb":0.0479239,"ub":0.24395,"k":5,"estudos":1},"opc":{"mu":0.177718,"lb":0.157027,"ub":0.198409,"k":98,"estudos":48},"reciclado":{"mu":0.196443,"lb":0.171605,"ub":0.22128,"k":53,"estudos":15},"scm":{"mu":0.147863,"lb":0.122682,"ub":0.173044,"k":113,"estudos":26},"uhpc":{"mu":0.144195,"lb":0.110159,"ub":0.178231,"k":25,"estudos":9}}},"ps|portland|com|citn":{"k":1256,"estudos":359,"global":{"mu":0.194114,"lb":0.185265,"ub":0.202962,"pi_lb":0.0486987,"pi_ub":0.339528,"i2":99.8493},"familias":{"concreto_armado":{"mu":0.266394,"lb":0.239997,"ub":0.29279,"k":103,"estudos":42},"opc":{"mu":0.192362,"lb":0.182385,"ub":0.202339,"k":504,"estudos":250},"reciclado":{"mu":0.203411,"lb":0.189567,"ub":0.217255,"k":191,"estudos":73},"scm":{"mu":0.16895,"lb":0.157466,"ub":0.180433,"k":419,"estudos":113},"uhpc":{"mu":0.147121,"lb":0.11626,"ub":0.177983,"k":39,"estudos":16}}},"p|portland|com|citn":{"k":958,"estudos":280,"global":{"mu":0.200048,"lb":0.189904,"ub":0.210191,"pi_lb":0.0526631,"pi_ub":0.347432,"i2":99.8831},"familias":{"concreto_armado":{"mu":0.267011,"lb":0.238536,"ub":0.295485,"k":94,"estudos":37},"opc":{"mu":0.197724,"lb":0.186332,"ub":0.209116,"k":406,"estudos":202},"reciclado":{"mu":0.204605,"lb":0.188296,"ub":0.220915,"k":138,"estudos":58},"scm":{"mu":0.174537,"lb":0.161653,"ub":0.187421,"k":306,"estudos":87},"uhpc":{"mu":0.137902,"lb":0.0788073,"ub":0.196996,"k":14,"estudos":7}}},"s|portland|com|citn":{"k":298,"estudos":79,"global":{"mu":0.173253,"lb":0.156314,"ub":0.190192,"pi_lb":0.0426855,"pi_ub":0.303821,"i2":98.5782},"familias":{"concreto_armado":{"mu":0.272596,"lb":0.194944,"ub":0.350249,"k":9,"estudos":5},"opc":{"mu":0.177899,"lb":0.15692,"ub":0.198879,"k":98,"estudos":48},"reciclado":{"mu":0.1962,"lb":0.170882,"ub":0.221518,"k":53,"estudos":15},"scm":{"mu":0.147275,"lb":0.121303,"ub":0.173248,"k":113,"estudos":26},"uhpc":{"mu":0.142778,"lb":0.107857,"ub":0.177699,"k":25,"estudos":9}}}}};
  var VIDA_FAM = {"o":{"n_fam":84,"fam":61.65,"n_mod":9,"mod":95.89,"n_nor":250,"nor":53.12},"s":{"n_fam":26,"fam":59.56,"n_mod":4,"mod":76.9,"n_nor":113,"nor":50.97},"u":{"n_fam":2,"fam":196.0,"n_mod":1,"mod":302.0,"n_nor":16,"nor":53.12},"g":{"n_fam":4,"fam":42.5,"n_mod":0,"mod":109.47,"n_nor":57,"nor":50.44},"c":{"n_fam":28,"fam":80.46,"n_mod":2,"mod":167.31,"n_nor":43,"nor":58.9},"l":{"n_fam":1,"fam":30.0,"n_mod":0,"mod":109.47,"n_nor":10,"nor":50.5},"_global":{"n_fam":159,"fam":64.88,"n_mod":17,"mod":109.47,"n_nor":563,"nor":52.59},"b":{"n_fam":0,"fam":64.88,"n_mod":0,"mod":109.47,"n_nor":1,"nor":50.0},"r":{"n_fam":14,"fam":53.12,"n_mod":1,"mod":53.7,"n_nor":73,"nor":51.44}};
  var MODELO_MIN_ESTUDOS = 2;
  /* F63 (Kiê, 2026-11-27): transporte até a obra (A4). A4[i] alinhado com DATA[i]:
     [grupo, coef betoneira, coef truck 3e, coef carreta 4e, coef carreta 5e] em
     kg CO₂-eq/(m³·km) (factor SIDAC × massa específica; motor_a4.py da RSL).
     grupo: 's' = A4 comprovadamente fora do valor (somável, F38), 'p' = provável,
     'n' = já incluído, 'i' = incerto. A4MODELO = grelha do modelo (exportar_a4_site.R).
     Gerados por metanalise/inserir_a4_site.py no repositório da RSL. */
  var A4 = [["p",0.195,0.1365,0.1365,0.117],["s",0.2342,0.1639,0.1639,0.1405],["n",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.23,0.161,0.161,0.138],["n",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["s",0.229,0.1603,0.1603,0.1374],["n",0.2336,0.1635,0.1635,0.1402],["n",0.2358,0.1651,0.1651,0.1415],["n",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["s",0.2375,0.1663,0.1663,0.1425],["s",0.2374,0.1662,0.1662,0.1425],["p",0.1996,0.1397,0.1397,0.1198],["p",0.1998,0.1399,0.1399,0.1199],["n",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["i",0.237,0.1659,0.1659,0.1422],["s",0.2255,0.1579,0.1579,0.1353],["s",0.2307,0.1615,0.1615,0.1384],["s",0.2241,0.1569,0.1569,0.1345],["s",0.2288,0.1601,0.1601,0.1373],["s",0.2391,0.1674,0.1674,0.1435],["s",0.2478,0.1735,0.1735,0.1487],["p",0.24,0.168,0.168,0.144],["p",0.24,0.168,0.168,0.144],["p",0.187,0.1309,0.1309,0.1122],["n",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["s",0.232,0.1624,0.1624,0.1392],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.236,0.1652,0.1652,0.1416],["s",0.236,0.1652,0.1652,0.1416],["i",0.24,0.168,0.168,0.144],["i",0.2245,0.1572,0.1572,0.1347],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["p",0.1824,0.1276,0.1276,0.1094],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["i",0.2331,0.1632,0.1632,0.1399],["i",0.2331,0.1632,0.1632,0.1399],["i",0.2331,0.1632,0.1632,0.1399],["i",0.2331,0.1632,0.1632,0.1399],["i",0.2331,0.1632,0.1632,0.1399],["s",0.2343,0.164,0.164,0.1406],["s",0.2343,0.164,0.164,0.1406],["s",0.2161,0.1513,0.1513,0.1297],["s",0.2161,0.1513,0.1513,0.1297],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["p",0.23,0.161,0.161,0.138],["n",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["p",0.2334,0.1634,0.1634,0.14],["p",0.2304,0.1613,0.1613,0.1382],["p",0.2297,0.1608,0.1608,0.1378],["p",0.2291,0.1604,0.1604,0.1375],["n",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["i",0.2272,0.159,0.159,0.1363],["i",0.2388,0.1672,0.1672,0.1433],["i",0.2366,0.1656,0.1656,0.142],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["p",0.238,0.1666,0.1666,0.1428],["p",0.238,0.1666,0.1666,0.1428],["p",0.238,0.1666,0.1666,0.1428],["p",0.239,0.1673,0.1673,0.1434],["p",0.239,0.1673,0.1673,0.1434],["p",0.239,0.1673,0.1673,0.1434],["p",0.2214,0.155,0.155,0.1329],["p",0.2284,0.1599,0.1599,0.1371],["p",0.2354,0.1648,0.1648,0.1413],["s",0.2231,0.1562,0.1562,0.1339],["s",0.2473,0.1731,0.1731,0.1484],["s",0.2457,0.172,0.172,0.1474],["s",0.2446,0.1712,0.1712,0.1468],["s",0.243,0.1701,0.1701,0.1458],["s",0.2407,0.1685,0.1685,0.1444],["s",0.2418,0.1693,0.1693,0.1451],["s",0.2401,0.1681,0.1681,0.1441],["s",0.2391,0.1674,0.1674,0.1435],["s",0.238,0.1666,0.1666,0.1428],["s",0.2419,0.1693,0.1693,0.1451],["s",0.2407,0.1685,0.1685,0.1444],["s",0.2396,0.1677,0.1677,0.1438],["s",0.2386,0.167,0.167,0.1432],["p",0.2223,0.1556,0.1556,0.1334],["p",0.2167,0.1517,0.1517,0.13],["p",0.2193,0.1535,0.1535,0.1316],["p",0.2182,0.1527,0.1527,0.1309],["p",0.2221,0.1555,0.1555,0.1333],["p",0.2226,0.1558,0.1558,0.1336],["p",0.2234,0.1564,0.1564,0.134],["p",0.2231,0.1561,0.1561,0.1338],["p",0.2225,0.1557,0.1557,0.1335],["p",0.2218,0.1553,0.1553,0.1331],["p",0.2217,0.1552,0.1552,0.133],["p",0.2215,0.155,0.155,0.1329],["s",0.2382,0.1667,0.1667,0.1429],["s",0.2363,0.1654,0.1654,0.1418],["s",0.238,0.1666,0.1666,0.1428],["s",0.2396,0.1677,0.1677,0.1438],["s",0.2386,0.167,0.167,0.1432],["s",0.238,0.1666,0.1666,0.1428],["s",0.2382,0.1667,0.1667,0.1429],["s",0.2372,0.166,0.166,0.1423],["s",0.2371,0.166,0.166,0.1423],["s",0.234,0.1638,0.1638,0.1404],["s",0.234,0.1638,0.1638,0.1404],["s",0.2368,0.1658,0.1658,0.1421],["s",0.238,0.1666,0.1666,0.1428],["s",0.242,0.1694,0.1694,0.1452],["s",0.2421,0.1695,0.1695,0.1453],["s",0.2408,0.1685,0.1685,0.1445],["s",0.2638,0.1846,0.1846,0.1583],["s",0.2338,0.1637,0.1637,0.1403],["s",0.2266,0.1586,0.1586,0.136],["i",0.3038,0.2127,0.2127,0.1823],["s",0.24,0.168,0.168,0.144],["p",0.2358,0.165,0.165,0.1414],["s",0.243,0.1701,0.1701,0.1458],["s",0.2446,0.1712,0.1712,0.1467],["s",0.2473,0.1731,0.1731,0.1484],["s",0.197,0.1379,0.1379,0.1182],["s",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["p",0.2355,0.1649,0.1649,0.1413],["s",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["s",0.2319,0.1623,0.1623,0.1391],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["i",0.2308,0.1615,0.1615,0.1385],["s",0.2348,0.1644,0.1644,0.1409],["s",0.2362,0.1653,0.1653,0.1417],["s",0.2356,0.1649,0.1649,0.1414],["s",0.2367,0.1657,0.1657,0.142],["n",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["i",0.2371,0.166,0.166,0.1423],["i",0.2377,0.1664,0.1664,0.1426],["i",0.2381,0.1666,0.1666,0.1428],["i",0.2383,0.1668,0.1668,0.143],["i",0.2373,0.1661,0.1661,0.1424],["i",0.2378,0.1664,0.1664,0.1426],["i",0.237,0.1659,0.1659,0.1422],["i",0.24,0.168,0.168,0.144],["s",0.2384,0.1669,0.1669,0.143],["s",0.2257,0.158,0.158,0.1354],["s",0.2311,0.1618,0.1618,0.1387],["s",0.232,0.1624,0.1624,0.1392],["s",0.2203,0.1542,0.1542,0.1322],["p",0.24,0.168,0.168,0.144],["p",0.24,0.168,0.168,0.144],["p",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["s",0.2245,0.1572,0.1572,0.1347],["s",0.2213,0.1549,0.1549,0.1328],["n",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["s",0.2311,0.1618,0.1618,0.1387],["s",0.2304,0.1613,0.1613,0.1383],["s",0.23,0.161,0.161,0.138],["s",0.2295,0.1607,0.1607,0.1377],["s",0.2306,0.1614,0.1614,0.1384],["s",0.2304,0.1613,0.1613,0.1382],["s",0.2302,0.1611,0.1611,0.1381],["s",0.2296,0.1607,0.1607,0.1377],["s",0.2295,0.1606,0.1606,0.1377],["s",0.2292,0.1604,0.1604,0.1375],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["s",0.2357,0.165,0.165,0.1414],["s",0.2455,0.1719,0.1719,0.1473],["s",0.2367,0.1657,0.1657,0.142],["s",0.2372,0.166,0.166,0.1423],["s",0.2375,0.1663,0.1663,0.1425],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["s",0.2366,0.1657,0.1657,0.142],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.253,0.1771,0.1771,0.1518],["s",0.253,0.1771,0.1771,0.1518],["s",0.253,0.1771,0.1771,0.1518],["s",0.253,0.1771,0.1771,0.1518],["s",0.253,0.1771,0.1771,0.1518],["s",0.253,0.1771,0.1771,0.1518],["n",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["p",0.24,0.168,0.168,0.144],["p",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.21,0.147,0.147,0.126],["i",0.2298,0.1608,0.1608,0.1379],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["i",0.225,0.1575,0.1575,0.135],["i",0.245,0.1715,0.1715,0.147],["p",0.2421,0.1695,0.1695,0.1453],["i",0.2521,0.1765,0.1765,0.1512],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["i",0.1978,0.1384,0.1384,0.1187],["i",0.2093,0.1465,0.1465,0.1256],["i",0.1984,0.1389,0.1389,0.119],["i",0.1876,0.1313,0.1313,0.1125],["i",0.1766,0.1236,0.1236,0.106],["n",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.245,0.1715,0.1715,0.147],["s",0.189,0.1323,0.1323,0.1134],["s",0.191,0.1337,0.1337,0.1146],["n",0.24,0.168,0.168,0.144],["p",0.24,0.168,0.168,0.144],["p",0.24,0.168,0.168,0.144],["p",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["s",0.2245,0.1572,0.1572,0.1347],["n",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["p",0.24,0.168,0.168,0.144],["p",0.24,0.168,0.168,0.144],["p",0.24,0.168,0.168,0.144],["p",0.24,0.168,0.168,0.144],["p",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.232,0.1624,0.1624,0.1392],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.2353,0.1647,0.1647,0.1412],["s",0.2296,0.1607,0.1607,0.1377],["s",0.2335,0.1634,0.1634,0.1401],["s",0.2345,0.1642,0.1642,0.1407],["p",0.1967,0.1377,0.1377,0.118],["p",0.1972,0.1381,0.1381,0.1183],["p",0.1976,0.1383,0.1383,0.1186],["p",0.24,0.168,0.168,0.144],["p",0.24,0.168,0.168,0.144],["i",0.2433,0.1703,0.1703,0.146],["i",0.2433,0.1703,0.1703,0.146],["i",0.2433,0.1703,0.1703,0.146],["i",0.2255,0.1578,0.1578,0.1353],["i",0.2195,0.1537,0.1537,0.1317],["i",0.2433,0.1703,0.1703,0.146],["i",0.2433,0.1703,0.1703,0.146],["i",0.2433,0.1703,0.1703,0.146],["i",0.2255,0.1578,0.1578,0.1353],["i",0.2195,0.1537,0.1537,0.1317],["i",0.2433,0.1703,0.1703,0.146],["i",0.2433,0.1703,0.1703,0.146],["i",0.2433,0.1703,0.1703,0.146],["i",0.2255,0.1578,0.1578,0.1353],["i",0.2195,0.1537,0.1537,0.1317],["n",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["p",0.24,0.168,0.168,0.144],["p",0.2406,0.1684,0.1684,0.1444],["p",0.2379,0.1665,0.1665,0.1427],["p",0.2392,0.1674,0.1674,0.1435],["n",0.24,0.168,0.168,0.144],["p",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.2409,0.1686,0.1686,0.1445],["s",0.2418,0.1693,0.1693,0.1451],["s",0.243,0.1701,0.1701,0.1458],["s",0.2433,0.1703,0.1703,0.146],["s",0.2442,0.171,0.171,0.1465],["s",0.2451,0.1716,0.1716,0.1471],["s",0.2463,0.1724,0.1724,0.1478],["s",0.2444,0.1711,0.1711,0.1467],["s",0.2453,0.1717,0.1717,0.1472],["s",0.2462,0.1724,0.1724,0.1477],["s",0.2475,0.1732,0.1732,0.1485],["p",0.235,0.1645,0.1645,0.141],["p",0.235,0.1645,0.1645,0.141],["p",0.235,0.1645,0.1645,0.141],["p",0.235,0.1645,0.1645,0.141],["p",0.235,0.1645,0.1645,0.141],["p",0.2186,0.153,0.153,0.1312],["p",0.2186,0.153,0.153,0.1312],["p",0.2186,0.153,0.153,0.1312],["p",0.2186,0.153,0.153,0.1312],["p",0.2186,0.153,0.153,0.1312],["p",0.249,0.1743,0.1743,0.1494],["p",0.249,0.1743,0.1743,0.1494],["p",0.249,0.1743,0.1743,0.1494],["p",0.249,0.1743,0.1743,0.1494],["p",0.249,0.1743,0.1743,0.1494],["p",0.2058,0.1441,0.1441,0.1235],["p",0.2058,0.1441,0.1441,0.1235],["p",0.2058,0.1441,0.1441,0.1235],["p",0.2058,0.1441,0.1441,0.1235],["p",0.2058,0.1441,0.1441,0.1235],["p",0.2358,0.1651,0.1651,0.1415],["p",0.2358,0.1651,0.1651,0.1415],["p",0.2358,0.1651,0.1651,0.1415],["p",0.2358,0.1651,0.1651,0.1415],["p",0.2358,0.1651,0.1651,0.1415],["i",0.2372,0.166,0.166,0.1423],["i",0.2343,0.164,0.164,0.1406],["i",0.2373,0.1661,0.1661,0.1424],["i",0.2357,0.165,0.165,0.1414],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.1427,0.0999,0.0999,0.0856],["s",0.1368,0.0958,0.0958,0.0821],["s",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["s",0.2291,0.1604,0.1604,0.1375],["s",0.2282,0.1597,0.1597,0.1369],["s",0.2284,0.1599,0.1599,0.137],["s",0.2279,0.1595,0.1595,0.1367],["n",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["p",0.2317,0.1622,0.1622,0.139],["p",0.2316,0.1621,0.1621,0.139],["p",0.2383,0.1668,0.1668,0.143],["s",0.245,0.1715,0.1715,0.147],["i",0.2058,0.1441,0.1441,0.1235],["i",0.2094,0.1466,0.1466,0.1256],["n",0.24,0.168,0.168,0.144],["p",0.24,0.168,0.168,0.144],["p",0.24,0.168,0.168,0.144],["p",0.24,0.168,0.168,0.144],["p",0.24,0.168,0.168,0.144],["p",0.24,0.168,0.168,0.144],["p",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["p",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["p",0.2447,0.1713,0.1713,0.1468],["p",0.2402,0.1681,0.1681,0.1441],["p",0.2402,0.1681,0.1681,0.1441],["p",0.2419,0.1694,0.1694,0.1452],["p",0.2419,0.1694,0.1694,0.1452],["i",0.24,0.168,0.168,0.144],["s",0.2296,0.1607,0.1607,0.1378],["n",0.24,0.168,0.168,0.144],["p",0.24,0.168,0.168,0.144],["s",0.201,0.1407,0.1407,0.1206],["s",0.2232,0.1562,0.1562,0.1339],["i",0.2432,0.1702,0.1702,0.1459],["i",0.2437,0.1706,0.1706,0.1462],["i",0.2449,0.1714,0.1714,0.1469],["i",0.25,0.175,0.175,0.15],["i",0.2286,0.16,0.16,0.1372],["i",0.2178,0.1525,0.1525,0.1307],["p",0.2354,0.1648,0.1648,0.1412],["p",0.2318,0.1623,0.1623,0.1391],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.21,0.147,0.147,0.126],["s",0.2015,0.141,0.141,0.1209],["i",0.24,0.168,0.168,0.144],["p",0.253,0.1771,0.1771,0.1518],["p",0.1974,0.1382,0.1382,0.1184],["p",0.1989,0.1392,0.1392,0.1193],["s",0.2251,0.1576,0.1576,0.1351],["s",0.2285,0.16,0.16,0.1371],["s",0.2353,0.1647,0.1647,0.1412],["s",0.2614,0.183,0.183,0.1568],["s",0.2648,0.1854,0.1854,0.1589],["s",0.2716,0.1901,0.1901,0.163],["i",0.2438,0.1707,0.1707,0.1463],["p",0.2305,0.1613,0.1613,0.1383],["p",0.2313,0.1619,0.1619,0.1388],["p",0.2301,0.1611,0.1611,0.1381],["p",0.2362,0.1654,0.1654,0.1417],["p",0.236,0.1652,0.1652,0.1416],["s",0.24,0.168,0.168,0.144],["s",0.2191,0.1534,0.1534,0.1314],["s",0.2399,0.1679,0.1679,0.1439],["i",0.2409,0.1686,0.1686,0.1445],["i",0.24,0.168,0.168,0.144],["s",0.239,0.1673,0.1673,0.1434],["s",0.2146,0.1502,0.1502,0.1287],["s",0.2487,0.1741,0.1741,0.1492],["s",0.24,0.168,0.168,0.144],["p",0.2401,0.1681,0.1681,0.1441],["p",0.2401,0.168,0.168,0.144],["p",0.2367,0.1657,0.1657,0.142],["p",0.2367,0.1657,0.1657,0.142],["p",0.2367,0.1657,0.1657,0.142],["p",0.2327,0.1629,0.1629,0.1396],["s",0.2401,0.1681,0.1681,0.1441],["s",0.2401,0.1681,0.1681,0.1441],["s",0.2429,0.17,0.17,0.1457],["s",0.2447,0.1713,0.1713,0.1468],["i",0.2584,0.1809,0.1809,0.155],["i",0.2832,0.1982,0.1982,0.1699],["i",0.2832,0.1982,0.1982,0.1699],["s",0.24,0.168,0.168,0.144],["s",0.232,0.1624,0.1624,0.1392],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["s",0.2608,0.1825,0.1825,0.1565],["s",0.2608,0.1825,0.1825,0.1565],["s",0.2608,0.1825,0.1825,0.1565],["s",0.24,0.168,0.168,0.144],["p",0.2281,0.1597,0.1597,0.1369],["i",0.2439,0.1707,0.1707,0.1464],["s",0.2426,0.1698,0.1698,0.1455],["n",0.24,0.168,0.168,0.144],["i",0.2326,0.1628,0.1628,0.1396],["n",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["p",0.24,0.168,0.168,0.144],["s",0.2358,0.1651,0.1651,0.1415],["s",0.2358,0.1651,0.1651,0.1415],["s",0.2362,0.1653,0.1653,0.1417],["s",0.2364,0.1655,0.1655,0.1418],["s",0.2367,0.1657,0.1657,0.142],["p",0.24,0.168,0.168,0.144],["p",0.24,0.168,0.168,0.144],["s",0.2372,0.1661,0.1661,0.1423],["s",0.2334,0.1634,0.1634,0.14],["s",0.2183,0.1528,0.1528,0.131],["s",0.2585,0.181,0.181,0.1551],["s",0.2585,0.181,0.181,0.1551],["s",0.2585,0.181,0.181,0.1551],["s",0.2585,0.181,0.181,0.1551],["s",0.2585,0.181,0.181,0.1551],["s",0.2586,0.181,0.181,0.1552],["s",0.2585,0.181,0.181,0.1551],["s",0.24,0.168,0.168,0.144],["s",0.214,0.1498,0.1498,0.1284],["s",0.214,0.1498,0.1498,0.1284],["s",0.215,0.1505,0.1505,0.129],["s",0.209,0.1463,0.1463,0.1254],["s",0.21,0.147,0.147,0.126],["s",0.211,0.1477,0.1477,0.1266],["s",0.2416,0.1691,0.1691,0.145],["s",0.2459,0.1721,0.1721,0.1475],["s",0.2421,0.1695,0.1695,0.1453],["s",0.2425,0.1698,0.1698,0.1455],["s",0.2321,0.1625,0.1625,0.1392],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.2416,0.1691,0.1691,0.1449],["s",0.2168,0.1518,0.1518,0.1301],["s",0.232,0.1624,0.1624,0.1392],["s",0.231,0.1617,0.1617,0.1386],["s",0.2367,0.1657,0.1657,0.142],["p",0.2637,0.1846,0.1846,0.1582],["p",0.2637,0.1846,0.1846,0.1582],["p",0.259,0.1813,0.1813,0.1554],["p",0.2561,0.1792,0.1792,0.1536],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["p",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["s",0.2053,0.1437,0.1437,0.1232],["n",0.24,0.168,0.168,0.144],["s",0.242,0.1694,0.1694,0.1452],["s",0.2171,0.1519,0.1519,0.1302],["s",0.2352,0.1646,0.1646,0.1411],["s",0.2329,0.163,0.163,0.1397],["s",0.2332,0.1632,0.1632,0.1399],["n",0.24,0.168,0.168,0.144],["i",0.2013,0.1409,0.1409,0.1208],["i",0.2014,0.1409,0.1409,0.1208],["i",0.2014,0.141,0.141,0.1209],["i",0.2015,0.141,0.141,0.1209],["s",0.2174,0.1522,0.1522,0.1304],["s",0.2196,0.1537,0.1537,0.1318],["s",0.2175,0.1522,0.1522,0.1305],["i",0.2038,0.1427,0.1427,0.1223],["i",0.2038,0.1427,0.1427,0.1223],["i",0.2038,0.1427,0.1427,0.1223],["n",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["s",0.2281,0.1597,0.1597,0.1369],["s",0.2271,0.159,0.159,0.1363],["i",0.2509,0.1756,0.1756,0.1505],["i",0.2378,0.1665,0.1665,0.1427],["i",0.2395,0.1676,0.1676,0.1437],["i",0.2393,0.1675,0.1675,0.1436],["i",0.2417,0.1692,0.1692,0.145],["n",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["s",0.2214,0.155,0.155,0.1329],["s",0.24,0.168,0.168,0.144],["p",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["i",0.2261,0.1583,0.1583,0.1357],["i",0.2238,0.1566,0.1566,0.1343],["s",0.2182,0.1527,0.1527,0.1309],["s",0.2167,0.1517,0.1517,0.13],["s",0.2104,0.1473,0.1473,0.1262],["s",0.205,0.1435,0.1435,0.123],["s",0.2399,0.1679,0.1679,0.1439],["s",0.2399,0.1679,0.1679,0.1439],["s",0.24,0.168,0.168,0.144],["p",0.2054,0.1437,0.1437,0.1232],["p",0.2063,0.1444,0.1444,0.1237],["p",0.1822,0.1275,0.1275,0.1093],["p",0.2541,0.1779,0.1779,0.1525],["p",0.2427,0.1699,0.1699,0.1456],["p",0.1911,0.1338,0.1338,0.1147],["p",0.2324,0.1627,0.1627,0.1394],["p",0.2533,0.1773,0.1773,0.152],["s",0.2402,0.1681,0.1681,0.1441],["s",0.2297,0.1608,0.1608,0.1378],["s",0.24,0.168,0.168,0.144],["s",0.2468,0.1728,0.1728,0.1481],["s",0.2474,0.1732,0.1732,0.1484],["s",0.2485,0.1739,0.1739,0.1491],["s",0.2363,0.1654,0.1654,0.1418],["p",0.2259,0.1581,0.1581,0.1355],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["p",0.24,0.168,0.168,0.144],["p",0.24,0.168,0.168,0.144],["p",0.24,0.168,0.168,0.144],["p",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.2329,0.163,0.163,0.1397],["n",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["p",0.24,0.168,0.168,0.144],["p",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["i",0.2129,0.149,0.149,0.1277],["i",0.213,0.1491,0.1491,0.1278],["i",0.2125,0.1488,0.1488,0.1275],["i",0.2127,0.1489,0.1489,0.1276],["i",0.2124,0.1487,0.1487,0.1274],["i",0.21,0.147,0.147,0.126],["i",0.2101,0.1471,0.1471,0.1261],["i",0.2097,0.1468,0.1468,0.1258],["i",0.2099,0.1469,0.1469,0.1259],["p",0.2444,0.1711,0.1711,0.1466],["i",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["p",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["s",0.2317,0.1622,0.1622,0.139],["s",0.2306,0.1614,0.1614,0.1383],["s",0.2325,0.1628,0.1628,0.1395],["s",0.2315,0.1621,0.1621,0.1389],["p",0.24,0.168,0.168,0.144],["p",0.24,0.168,0.168,0.144],["p",0.24,0.168,0.168,0.144],["p",0.24,0.168,0.168,0.144],["p",0.24,0.168,0.168,0.144],["p",0.24,0.168,0.168,0.144],["p",0.24,0.168,0.168,0.144],["s",0.2274,0.1592,0.1592,0.1364],["p",0.2153,0.1507,0.1507,0.1292],["p",0.24,0.168,0.168,0.144],["p",0.23,0.161,0.161,0.138],["p",0.24,0.168,0.168,0.144],["p",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["p",0.2366,0.1656,0.1656,0.1419],["s",0.2324,0.1627,0.1627,0.1394],["s",0.2362,0.1653,0.1653,0.1417],["s",0.2394,0.1676,0.1676,0.1437],["i",0.2549,0.1785,0.1785,0.153],["p",0.24,0.168,0.168,0.144],["s",0.2376,0.1663,0.1663,0.1426],["s",0.2262,0.1584,0.1584,0.1357],["s",0.241,0.1687,0.1687,0.1446],["s",0.2001,0.1401,0.1401,0.1201],["s",0.2264,0.1585,0.1585,0.1358],["i",0.24,0.168,0.168,0.144],["s",0.0,0.0,0.0,0.0],["s",0.0,0.0,0.0,0.0],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["p",0.2293,0.1605,0.1605,0.1376],["p",0.2365,0.1656,0.1656,0.1419],["s",0.2357,0.165,0.165,0.1414],["s",0.2392,0.1674,0.1674,0.1435],["s",0.2438,0.1707,0.1707,0.1463],["n",0.24,0.168,0.168,0.144],["p",0.2367,0.1657,0.1657,0.142],["s",0.2493,0.1745,0.1745,0.1496],["s",0.2482,0.1737,0.1737,0.1489],["s",0.2438,0.1707,0.1707,0.1463],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["p",0.24,0.168,0.168,0.144],["p",0.24,0.168,0.168,0.144],["p",0.24,0.168,0.168,0.144],["p",0.24,0.168,0.168,0.144],["p",0.24,0.168,0.168,0.144],["p",0.24,0.168,0.168,0.144],["p",0.24,0.168,0.168,0.144],["p",0.24,0.168,0.168,0.144],["p",0.24,0.168,0.168,0.144],["p",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["s",0.2312,0.1618,0.1618,0.1387],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["p",0.2463,0.1724,0.1724,0.1478],["p",0.2511,0.1757,0.1757,0.1506],["p",0.2565,0.1795,0.1795,0.1539],["p",0.2581,0.1807,0.1807,0.1549],["p",0.265,0.1855,0.1855,0.159],["p",0.24,0.168,0.168,0.144],["p",0.24,0.168,0.168,0.144],["p",0.24,0.168,0.168,0.144],["p",0.24,0.168,0.168,0.144],["p",0.24,0.168,0.168,0.144],["p",0.24,0.168,0.168,0.144],["p",0.24,0.168,0.168,0.144],["p",0.24,0.168,0.168,0.144],["p",0.24,0.168,0.168,0.144],["p",0.24,0.168,0.168,0.144],["p",0.24,0.168,0.168,0.144],["p",0.24,0.168,0.168,0.144],["p",0.24,0.168,0.168,0.144],["p",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["p",0.24,0.168,0.168,0.144],["p",0.2194,0.1536,0.1536,0.1316],["p",0.243,0.1701,0.1701,0.1458],["s",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["s",0.2289,0.1602,0.1602,0.1373],["s",0.228,0.1596,0.1596,0.1368],["s",0.2271,0.1589,0.1589,0.1362],["s",0.2261,0.1583,0.1583,0.1357],["s",0.2252,0.1576,0.1576,0.1351],["p",0.24,0.168,0.168,0.144],["p",0.24,0.168,0.168,0.144],["p",0.24,0.168,0.168,0.144],["p",0.24,0.168,0.168,0.144],["p",0.24,0.168,0.168,0.144],["p",0.24,0.168,0.168,0.144],["p",0.24,0.168,0.168,0.144],["p",0.24,0.168,0.168,0.144],["p",0.24,0.168,0.168,0.144],["p",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["s",0.2064,0.1445,0.1445,0.1238],["p",0.2349,0.1644,0.1644,0.1409],["p",0.2349,0.1644,0.1644,0.1409],["p",0.24,0.168,0.168,0.144],["s",0.2109,0.1476,0.1476,0.1265],["s",0.19,0.133,0.133,0.114],["s",0.1832,0.1282,0.1282,0.1099],["s",0.189,0.1323,0.1323,0.1134],["s",0.1808,0.1266,0.1266,0.1085],["p",0.24,0.168,0.168,0.144],["p",0.24,0.168,0.168,0.144],["p",0.24,0.168,0.168,0.144],["p",0.24,0.168,0.168,0.144],["p",0.24,0.168,0.168,0.144],["s",0.2477,0.1734,0.1734,0.1486],["s",0.2536,0.1775,0.1775,0.1522],["s",0.2378,0.1664,0.1664,0.1427],["s",0.2428,0.1699,0.1699,0.1457],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["p",0.24,0.168,0.168,0.144],["p",0.24,0.168,0.168,0.144],["p",0.24,0.168,0.168,0.144],["p",0.24,0.168,0.168,0.144],["p",0.24,0.168,0.168,0.144],["p",0.24,0.168,0.168,0.144],["p",0.24,0.168,0.168,0.144],["p",0.24,0.168,0.168,0.144],["p",0.24,0.168,0.168,0.144],["p",0.24,0.168,0.168,0.144],["p",0.24,0.168,0.168,0.144],["p",0.24,0.168,0.168,0.144],["p",0.24,0.168,0.168,0.144],["p",0.24,0.168,0.168,0.144],["p",0.24,0.168,0.168,0.144],["p",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["p",0.236,0.1652,0.1652,0.1416],["p",0.2355,0.1649,0.1649,0.1413],["p",0.236,0.1652,0.1652,0.1416],["p",0.2364,0.1655,0.1655,0.1418],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["p",0.2322,0.1625,0.1625,0.1393],["p",0.2322,0.1625,0.1625,0.1393],["p",0.2322,0.1625,0.1625,0.1393],["i",0.2547,0.1783,0.1783,0.1528],["i",0.2389,0.1673,0.1673,0.1434],["i",0.2512,0.1759,0.1759,0.1507],["p",0.2265,0.1586,0.1586,0.1359],["p",0.227,0.1589,0.1589,0.1362],["p",0.228,0.1596,0.1596,0.1368],["i",0.24,0.168,0.168,0.144],["s",0.2296,0.1607,0.1607,0.1378],["s",0.2296,0.1607,0.1607,0.1378],["i",0.0,0.0,0.0,0.0],["i",0.0,0.0,0.0,0.0],["i",0.0,0.0,0.0,0.0],["s",0.182,0.1274,0.1274,0.1092],["p",0.243,0.1701,0.1701,0.1458],["p",0.2417,0.1692,0.1692,0.145],["p",0.2377,0.1664,0.1664,0.1426],["p",0.2383,0.1668,0.1668,0.143],["p",0.2375,0.1663,0.1663,0.1425],["p",0.2333,0.1633,0.1633,0.14],["s",0.24,0.168,0.168,0.144],["s",0.0,0.0,0.0,0.0],["s",0.0,0.0,0.0,0.0],["s",0.0,0.0,0.0,0.0],["s",0.0,0.0,0.0,0.0],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["i",0.2246,0.1572,0.1572,0.1348],["p",0.2344,0.1641,0.1641,0.1406],["p",0.2361,0.1652,0.1652,0.1416],["p",0.2362,0.1653,0.1653,0.1417],["p",0.2362,0.1653,0.1653,0.1417],["p",0.2357,0.165,0.165,0.1414],["p",0.2302,0.1612,0.1612,0.1381],["p",0.231,0.1617,0.1617,0.1386],["p",0.2362,0.1653,0.1653,0.1417],["p",0.2325,0.1628,0.1628,0.1395],["p",0.2325,0.1628,0.1628,0.1395],["p",0.2325,0.1628,0.1628,0.1395],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["s",0.242,0.1694,0.1694,0.1452],["n",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["i",0.1668,0.1168,0.1168,0.1001],["s",0.2348,0.1644,0.1644,0.1409],["s",0.2306,0.1614,0.1614,0.1383],["s",0.24,0.168,0.168,0.144],["s",0.2337,0.1636,0.1636,0.1402],["s",0.2301,0.161,0.161,0.138],["s",0.24,0.168,0.168,0.144],["s",0.2617,0.1832,0.1832,0.157],["s",0.256,0.1792,0.1792,0.1536],["s",0.2527,0.1769,0.1769,0.1516],["s",0.26,0.182,0.182,0.156],["s",0.245,0.1715,0.1715,0.147],["s",0.2378,0.1665,0.1665,0.1427],["s",0.239,0.1673,0.1673,0.1434],["s",0.2375,0.1663,0.1663,0.1425],["s",0.2395,0.1677,0.1677,0.1437],["n",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["p",0.2262,0.1583,0.1583,0.1357],["p",0.2266,0.1586,0.1586,0.136],["p",0.2369,0.1658,0.1658,0.1421],["p",0.2369,0.1658,0.1658,0.1421],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["p",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["p",0.2256,0.1579,0.1579,0.1354],["p",0.2405,0.1683,0.1683,0.1443],["p",0.24,0.168,0.168,0.144],["p",0.24,0.168,0.168,0.144],["p",0.2214,0.155,0.155,0.1328],["n",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["p",0.2476,0.1733,0.1733,0.1486],["p",0.247,0.1729,0.1729,0.1482],["p",0.2454,0.1718,0.1718,0.1472],["p",0.2448,0.1713,0.1713,0.1469],["p",0.24,0.168,0.168,0.144],["p",0.24,0.168,0.168,0.144],["p",0.24,0.168,0.168,0.144],["p",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["s",0.2375,0.1662,0.1662,0.1425],["s",0.2375,0.1662,0.1662,0.1425],["s",0.2375,0.1662,0.1662,0.1425],["s",0.2375,0.1662,0.1662,0.1425],["s",0.2278,0.1594,0.1594,0.1367],["s",0.2278,0.1594,0.1594,0.1367],["s",0.2278,0.1594,0.1594,0.1367],["s",0.2278,0.1594,0.1594,0.1367],["s",0.218,0.1526,0.1526,0.1308],["s",0.218,0.1526,0.1526,0.1308],["s",0.218,0.1526,0.1526,0.1308],["s",0.218,0.1526,0.1526,0.1308],["s",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["p",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["s",0.2302,0.1611,0.1611,0.1381],["s",0.2308,0.1616,0.1616,0.1385],["n",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["i",0.2378,0.1665,0.1665,0.1427],["i",0.2368,0.1658,0.1658,0.1421],["i",0.2347,0.1643,0.1643,0.1408],["i",0.2337,0.1636,0.1636,0.1402],["i",0.2315,0.162,0.162,0.1389],["i",0.2306,0.1614,0.1614,0.1384],["i",0.2284,0.1599,0.1599,0.137],["i",0.2275,0.1593,0.1593,0.1365],["i",0.2253,0.1577,0.1577,0.1352],["i",0.2244,0.1571,0.1571,0.1346],["n",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["p",0.24,0.168,0.168,0.144],["p",0.24,0.168,0.168,0.144],["p",0.24,0.168,0.168,0.144],["p",0.24,0.168,0.168,0.144],["p",0.24,0.168,0.168,0.144],["p",0.24,0.168,0.168,0.144],["p",0.24,0.168,0.168,0.144],["p",0.24,0.168,0.168,0.144],["p",0.24,0.168,0.168,0.144],["p",0.24,0.168,0.168,0.144],["p",0.24,0.168,0.168,0.144],["p",0.24,0.168,0.168,0.144],["p",0.24,0.168,0.168,0.144],["p",0.24,0.168,0.168,0.144],["p",0.24,0.168,0.168,0.144],["p",0.24,0.168,0.168,0.144],["i",0.2431,0.1702,0.1702,0.1459],["i",0.2432,0.1702,0.1702,0.1459],["i",0.2394,0.1676,0.1676,0.1436],["i",0.2394,0.1676,0.1676,0.1437],["i",0.2417,0.1692,0.1692,0.145],["i",0.2418,0.1693,0.1693,0.1451],["i",0.241,0.1687,0.1687,0.1446],["i",0.2413,0.1689,0.1689,0.1448],["i",0.2413,0.1689,0.1689,0.1448],["i",0.2405,0.1683,0.1683,0.1443],["i",0.2405,0.1684,0.1684,0.1443],["i",0.2399,0.1679,0.1679,0.1439],["i",0.2399,0.1679,0.1679,0.1439],["i",0.2383,0.1668,0.1668,0.143],["i",0.2383,0.1668,0.1668,0.143],["i",0.2419,0.1693,0.1693,0.1451],["i",0.2419,0.1693,0.1693,0.1451],["i",0.2412,0.1688,0.1688,0.1447],["i",0.2412,0.1689,0.1689,0.1447],["s",0.1962,0.1374,0.1374,0.1177],["s",0.1985,0.1389,0.1389,0.1191],["s",0.1982,0.1387,0.1387,0.1189],["s",0.1992,0.1395,0.1395,0.1195],["s",0.1983,0.1388,0.1388,0.119],["s",0.1958,0.137,0.137,0.1174],["s",0.1979,0.1385,0.1385,0.1187],["s",0.198,0.1386,0.1386,0.1188],["s",0.1975,0.1383,0.1383,0.1185],["s",0.1982,0.1387,0.1387,0.1189],["s",0.197,0.1379,0.1379,0.1182],["n",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["s",0.2384,0.1669,0.1669,0.143],["s",0.238,0.1666,0.1666,0.1428],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.2419,0.1694,0.1694,0.1452],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["i",0.2229,0.156,0.156,0.1337],["i",0.2155,0.1509,0.1509,0.1293],["i",0.2133,0.1493,0.1493,0.128],["p",0.2408,0.1685,0.1685,0.1445],["p",0.2429,0.17,0.17,0.1457],["s",0.2405,0.1683,0.1683,0.1443],["n",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["s",0.2361,0.1653,0.1653,0.1417],["s",0.2438,0.1707,0.1707,0.1463],["s",0.2361,0.1653,0.1653,0.1417],["s",0.2182,0.1527,0.1527,0.1309],["s",0.2167,0.1517,0.1517,0.13],["s",0.2104,0.1473,0.1473,0.1262],["s",0.2235,0.1565,0.1565,0.1341],["p",0.24,0.168,0.168,0.144],["p",0.24,0.168,0.168,0.144],["p",0.24,0.168,0.168,0.144],["p",0.24,0.168,0.168,0.144],["p",0.24,0.168,0.168,0.144],["s",0.2352,0.1647,0.1647,0.1411],["s",0.2429,0.1701,0.1701,0.1458],["s",0.2415,0.169,0.169,0.1449],["s",0.2401,0.168,0.168,0.144],["s",0.2387,0.1671,0.1671,0.1432],["s",0.2402,0.1681,0.1681,0.1441],["s",0.2342,0.164,0.164,0.1405],["s",0.2389,0.1672,0.1672,0.1433],["s",0.2342,0.164,0.164,0.1405],["s",0.2424,0.1697,0.1697,0.1454],["s",0.2384,0.1669,0.1669,0.143],["s",0.2462,0.1723,0.1723,0.1477],["s",0.2446,0.1712,0.1712,0.1467],["s",0.2445,0.1711,0.1711,0.1467],["s",0.2442,0.1709,0.1709,0.1465],["s",0.2435,0.1705,0.1705,0.1461],["s",0.2435,0.1705,0.1705,0.1461],["s",0.2447,0.1713,0.1713,0.1468],["s",0.2413,0.1689,0.1689,0.1448],["s",0.24,0.168,0.168,0.144],["s",0.2409,0.1686,0.1686,0.1445],["s",0.2396,0.1677,0.1677,0.1438],["s",0.241,0.1687,0.1687,0.1446],["s",0.241,0.1687,0.1687,0.1446],["s",0.241,0.1687,0.1687,0.1446],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["p",0.24,0.168,0.168,0.144],["p",0.2334,0.1634,0.1634,0.14],["p",0.2268,0.1587,0.1587,0.1361],["p",0.2268,0.1587,0.1587,0.1361],["p",0.2268,0.1587,0.1587,0.1361],["n",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["n",0.2265,0.1586,0.1586,0.1359],["n",0.2264,0.1585,0.1585,0.1358],["n",0.2347,0.1643,0.1643,0.1408],["n",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.24,0.168,0.168,0.144],["s",0.182,0.1274,0.1274,0.1092],["s",0.182,0.1274,0.1274,0.1092],["s",0.24,0.168,0.168,0.144],["s",0.2145,0.1502,0.1502,0.1287],["s",0.2309,0.1616,0.1616,0.1385],["s",0.2303,0.1612,0.1612,0.1382],["i",0.2439,0.1707,0.1707,0.1463],["n",0.24,0.168,0.168,0.144],["p",0.237,0.1659,0.1659,0.1422],["p",0.237,0.1659,0.1659,0.1422],["i",0.2038,0.1427,0.1427,0.1223],["i",0.2038,0.1427,0.1427,0.1223],["p",0.181,0.1267,0.1267,0.1086],["p",0.186,0.1302,0.1302,0.1116],["p",0.185,0.1295,0.1295,0.111],["p",0.192,0.1344,0.1344,0.1152],["p",0.183,0.1281,0.1281,0.1098],["p",0.2347,0.1643,0.1643,0.1408],["p",0.2374,0.1662,0.1662,0.1424],["p",0.2366,0.1657,0.1657,0.142],["p",0.2304,0.1613,0.1613,0.1382],["s",0.2239,0.1567,0.1567,0.1343],["s",0.2231,0.1562,0.1562,0.1339],["s",0.2231,0.1562,0.1562,0.1339],["s",0.2217,0.1552,0.1552,0.133],["s",0.2217,0.1552,0.1552,0.133],["s",0.2231,0.1562,0.1562,0.1339],["s",0.2217,0.1552,0.1552,0.133],["s",0.2217,0.1552,0.1552,0.133],["i",0.2326,0.1628,0.1628,0.1396],["i",0.2326,0.1628,0.1628,0.1396],["i",0.2326,0.1628,0.1628,0.1396],["i",0.2326,0.1628,0.1628,0.1396],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["i",0.2292,0.1604,0.1604,0.1375],["i",0.2238,0.1567,0.1567,0.1343],["i",0.2238,0.1567,0.1567,0.1343],["i",0.2238,0.1567,0.1567,0.1343],["i",0.2238,0.1567,0.1567,0.1343],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["n",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["i",0.24,0.168,0.168,0.144],["p",0.226,0.1582,0.1582,0.1356]];
  var A4MODELO = {"gerado":"2026-12-01","base":"estrato principal, CO2 sem desconto (F9); A4 s<c3><b3> no grupo sim (F38) ou sim+provavel (op<c3><a7><c3><a3>o <c3><a0> parte); um ajuste por km-equivalente de betoneira x1 (F75)","k":1113,"estudos":302,"n_sim":528,"n_provavel":271,"referencia":[10.536,9.871,11.2],"e_max":2300,"km_max":300,"factores":[1,1.5,2.5],"massa_premissa_kg_m3":2400,"modos":{"betoneira":{"co2_kg_tkm":0.1,"capacidade_t":15.8,"capacidade_m3":8},"truck_3e":{"co2_kg_tkm":0.07,"capacidade_t":14,"capacidade_m3":null},"carreta_4e":{"co2_kg_tkm":0.07,"capacidade_t":33,"capacidade_m3":null},"carreta_5e":{"co2_kg_tkm":0.06,"capacidade_t":41.5,"capacidade_m3":null}},"curva":{"sim":[[10.5356,10.5384,10.5411,10.5439,10.5466,10.5494,10.5521,10.5549,10.5576,10.5604,10.5631,10.5659,10.5686,10.5714,10.5741,10.5769,10.5796,10.5824,10.5851,10.5879,10.5906,10.5933,10.5961,10.5988,10.6016,10.6043,10.6071,10.6098,10.6126,10.6153,10.618,10.6208,10.6235,10.6263,10.629,10.6318,10.6345,10.6372,10.64,10.6427,10.6455,10.6482,10.6509,10.6537,10.6564,10.6592,10.6619,10.6646,10.6674,10.6701,10.6728,10.6756,10.6783,10.6811,10.6838,10.6865,10.6893,10.692,10.6947,10.6975,10.7002,10.7029,10.7057,10.7084,10.7111,10.7139,10.7166,10.7193,10.7221,10.7248,10.7275,10.7303,10.733,10.7357,10.7384,10.7412,10.7439,10.7466,10.7494,10.7521,10.7548,10.7576,10.7603,10.763,10.7657,10.7685,10.7712,10.7739,10.7766,10.7794,10.7821,10.7848,10.7875,10.7903,10.793,10.7957,10.7984,10.8012,10.8039,10.8066,10.8093,10.812,10.8148,10.8175,10.8202,10.8229,10.8256,10.8284,10.8311,10.8338,10.8365,10.8392,10.842,10.8447,10.8474,10.8501,10.8528,10.8555,10.8583,10.861,10.8637,10.8664,10.8691,10.8718,10.8746,10.8773,10.88,10.8827,10.8854,10.8881,10.8908,10.8935,10.8963,10.899,10.9017,10.9044,10.9071,10.9098,10.9125,10.9152,10.9179,10.9206,10.9234,10.9261,10.9288,10.9315,10.9342,10.9369,10.9396,10.9423,10.945,10.9477,10.9504,10.9531,10.9558,10.9585,10.9612,10.9639,10.9666,10.9693,10.972,10.9747,10.9774,10.9801,10.9828,10.9855,10.9882,10.9909,10.9936,10.9963,10.999,11.0017,11.0044,11.0071,11.0098,11.0125,11.0152,11.0179,11.0206,11.0233,11.026,11.0287,11.0314,11.0341,11.0368,11.0395,11.0422,11.0449,11.0476,11.0502,11.0529,11.0556,11.0583,11.061,11.0637,11.0664,11.0691,11.0718,11.0745,11.0771,11.0798,11.0825,11.0852,11.0879,11.0906,11.0933,11.096,11.0986,11.1013,11.104,11.1067,11.1094,11.1121,11.1147,11.1174,11.1201,11.1228,11.1255,11.1282,11.1308,11.1335,11.1362,11.1389,11.1416,11.1442,11.1469,11.1496,11.1523,11.1549,11.1576,11.1603,11.163,11.1656,11.1683,11.171,11.1737,11.1764,11.179,11.1817,11.1844,11.187,11.1897,11.1924,11.1951,11.1977,11.2004,11.2031,11.2057,11.2084,11.2111,11.2138,11.2164,11.2191,11.2218,11.2244,11.2271,11.2298,11.2324,11.2351,11.2378,11.2404,11.2431,11.2458,11.2484,11.2511,11.2538,11.2564,11.2591,11.2617,11.2644,11.2671,11.2697,11.2724,11.275,11.2777,11.2804,11.283,11.2857,11.2883,11.291,11.2937,11.2963,11.299,11.3016,11.3043,11.3069,11.3096,11.3123,11.3149,11.3176,11.3202,11.3229,11.3255,11.3282,11.3308,11.3335,11.3361,11.3388,11.3414,11.3441,11.3467,11.3494,11.352,11.3547,11.3573,11.36,11.3626,11.3653,11.3679,11.3706,11.3732,11.3759,11.3785,11.3812,11.3838,11.3864,11.3891,11.3917,11.3944,11.397,11.3997,11.4023,11.4049,11.4076,11.4102,11.4129,11.4155,11.4182,11.4208,11.4234,11.4261,11.4287,11.4313,11.434,11.4366,11.4393,11.4419,11.4445,11.4472,11.4498,11.4524,11.4551,11.4577,11.4603,11.463,11.4656,11.4682,11.4709,11.4735,11.4761,11.4788,11.4814,11.484,11.4866,11.4893,11.4919,11.4945,11.4972,11.4998,11.5024,11.505,11.5077,11.5103,11.5129,11.5156,11.5182,11.5208,11.5234,11.526,11.5287,11.5313,11.5339,11.5365,11.5392,11.5418,11.5444,11.547,11.5496,11.5523,11.5549,11.5575,11.5601,11.5627,11.5654,11.568,11.5706,11.5732,11.5758,11.5784,11.5811,11.5837,11.5863,11.5889,11.5915,11.5941,11.5968,11.5994,11.602,11.6046,11.6072,11.6098,11.6124,11.615,11.6176,11.6202,11.6229,11.6255,11.6281,11.6307,11.6333,11.6359,11.6385,11.6411,11.6437,11.6463,11.6489,11.6515,11.6541,11.6567,11.6594,11.662,11.6646,11.6672,11.6698,11.6724,11.675,11.6776,11.6802,11.6828,11.6854,11.688,11.6906,11.6932,11.6958,11.6984,11.701,11.7036,11.7062,11.7088,11.7113,11.7139,11.7165,11.7191,11.7217,11.7243,11.7269,11.7295,11.7321,11.7347,11.7373,11.7399,11.7425,11.7451,11.7477,11.7502,11.7528,11.7554,11.758,11.7606,11.7632,11.7658,11.7684,11.771,11.7735,11.7761,11.7787,11.7813,11.7839,11.7865,11.7891,11.7916,11.7942,11.7968,11.7994,11.802,11.8046,11.8071,11.8097,11.8123,11.8149,11.8175,11.82,11.8226,11.8252,11.8278,11.8304,11.8329,11.8355,11.8381,11.8407,11.8432,11.8458,11.8484,11.851,11.8535,11.8561,11.8587,11.8613,11.8638,11.8664,11.869,11.8716,11.8741,11.8767,11.8793,11.8819,11.8844,11.887,11.8896,11.8921,11.8947,11.8973,11.8998,11.9024,11.905,11.9075,11.9101,11.9127,11.9152,11.9178,11.9204,11.9229,11.9255,11.9281,11.9306,11.9332,11.9358,11.9383,11.9409,11.9434,11.946,11.9486,11.9511,11.9537,11.9563,11.9588,11.9614,11.9639,11.9665,11.969,11.9716,11.9742,11.9767,11.9793,11.9818,11.9844,11.9869,11.9895,11.9921,11.9946,11.9972,11.9997,12.0023,12.0048,12.0074,12.0099,12.0125,12.015,12.0176,12.0201,12.0227,12.0252,12.0278,12.0303,12.0329,12.0354,12.038,12.0405,12.0431,12.0456,12.0482,12.0507,12.0533,12.0558,12.0584,12.0609,12.0635,12.066,12.0685,12.0711,12.0736,12.0762,12.0787,12.0813,12.0838,12.0863,12.0889,12.0914,12.094,12.0965,12.0991,12.1016,12.1041,12.1067,12.1092,12.1117,12.1143,12.1168,12.1194,12.1219,12.1244,12.127,12.1295,12.132,12.1346,12.1371,12.1396,12.1422,12.1447,12.1472,12.1498,12.1523,12.1548,12.1574,12.1599,12.1624,12.165,12.1675,12.17,12.1726,12.1751,12.1776,12.1802,12.1827,12.1852,12.1877,12.1903,12.1928,12.1953,12.1978,12.2004,12.2029,12.2054,12.208,12.2105,12.213,12.2155,12.218,12.2206,12.2231,12.2256,12.2281,12.2307,12.2332,12.2357,12.2382,12.2408,12.2433,12.2458,12.2483,12.2508,12.2534,12.2559,12.2584,12.2609,12.2634,12.2659,12.2685,12.271,12.2735,12.276,12.2785,12.281,12.2836,12.2861,12.2886,12.2911,12.2936,12.2961,12.2986,12.3012,12.3037,12.3062,12.3087,12.3112,12.3137,12.3162,12.3187,12.3213,12.3238,12.3263,12.3288,12.3313,12.3338,12.3363,12.3388,12.3413,12.3438,12.3463,12.3488,12.3514,12.3539,12.3564,12.3589,12.3614,12.3639,12.3664,12.3689,12.3714,12.3739,12.3764,12.3789,12.3814,12.3839,12.3864,12.3889,12.3914,12.3939,12.3964,12.3989,12.4014,12.4039,12.4064,12.4089,12.4114,12.4139,12.4164,12.4189,12.4214,12.4239,12.4264,12.4289,12.4314,12.4339,12.4364,12.4389,12.4414,12.4439,12.4464,12.4489,12.4514,12.4539,12.4564,12.4589,12.4613,12.4638,12.4663,12.4688,12.4713,12.4738,12.4763,12.4788,12.4813,12.4838,12.4863,12.4888,12.4912,12.4937,12.4962,12.4987,12.5012,12.5037,12.5062,12.5087,12.5112,12.5136,12.5161,12.5186,12.5211,12.5236,12.5261,12.5286,12.531,12.5335,12.536,12.5385,12.541,12.5435,12.5459,12.5484,12.5509,12.5534,12.5559,12.5584,12.5608,12.5633,12.5658,12.5683,12.5708,12.5732,12.5757,12.5782,12.5807,12.5832,12.5856,12.5881,12.5906,12.5931,12.5956,12.598,12.6005,12.603,12.6055,12.6079,12.6104,12.6129,12.6154,12.6178,12.6203,12.6228,12.6253,12.6277,12.6302,12.6327,12.6352,12.6376,12.6401,12.6426,12.6451,12.6475,12.65,12.6525,12.6549,12.6574,12.6599,12.6624,12.6648,12.6673,12.6698,12.6722,12.6747,12.6772,12.6796,12.6821,12.6846,12.687,12.6895,12.692,12.6945,12.6969,12.6994,12.7019,12.7043,12.7068,12.7093,12.7117,12.7142,12.7166,12.7191,12.7216,12.724,12.7265,12.729,12.7314,12.7339,12.7364,12.7388,12.7413,12.7437,12.7462,12.7487,12.7511,12.7536,12.7561,12.7585,12.761,12.7634,12.7659,12.7684,12.7708,12.7733,12.7757,12.7782,12.7806,12.7831,12.7856,12.788,12.7905,12.7929,12.7954,12.7979,12.8003,12.8028,12.8052,12.8077,12.8101,12.8126,12.815,12.8175,12.82,12.8224,12.8249,12.8273,12.8298,12.8322,12.8347,12.8371,12.8396,12.842,12.8445,12.8469,12.8494,12.8518,12.8543,12.8567,12.8592,12.8616,12.8641,12.8665,12.869,12.8714,12.8739,12.8763,12.8788,12.8812,12.8837,12.8861,12.8886,12.891,12.8935,12.8959,12.8984,12.9008,12.9033,12.9057,12.9082,12.9106,12.9131,12.9155,12.918,12.9204,12.9228,12.9253,12.9277,12.9302,12.9326,12.9351,12.9375,12.94,12.9424,12.9448,12.9473,12.9497,12.9522,12.9546,12.9571,12.9595,12.9619,12.9644,12.9668,12.9693,12.9717,12.9741,12.9766,12.979,12.9815,12.9839,12.9863,12.9888,12.9912,12.9937,12.9961,12.9985,13.001,13.0034,13.0059,13.0083,13.0107,13.0132,13.0156,13.018,13.0205,13.0229,13.0254,13.0278,13.0302,13.0327,13.0351,13.0375,13.04,13.0424,13.0448,13.0473,13.0497,13.0521,13.0546,13.057,13.0594,13.0619,13.0643,13.0667,13.0692,13.0716,13.074,13.0765,13.0789,13.0813,13.0838,13.0862,13.0886,13.0911,13.0935,13.0959,13.0984,13.1008,13.1032,13.1056,13.1081,13.1105,13.1129,13.1154,13.1178,13.1202,13.1227,13.1251,13.1275,13.1299,13.1324,13.1348,13.1372,13.1396,13.1421,13.1445,13.1469,13.1494,13.1518,13.1542,13.1566,13.1591,13.1615,13.1639,13.1663,13.1688,13.1712,13.1736,13.176,13.1785,13.1809,13.1833,13.1857,13.1882,13.1906,13.193,13.1954,13.1979,13.2003,13.2027,13.2051,13.2075,13.21,13.2124,13.2148,13.2172,13.2197,13.2221,13.2245,13.2269,13.2293,13.2318,13.2342,13.2366,13.239,13.2414,13.2439,13.2463,13.2487,13.2511,13.2535,13.256,13.2584,13.2608,13.2632,13.2656,13.2681,13.2705,13.2729,13.2753,13.2777,13.2801,13.2826,13.285,13.2874,13.2898,13.2922,13.2947,13.2971,13.2995,13.3019,13.3043,13.3067,13.3091,13.3116,13.314,13.3164,13.3188,13.3212,13.3236,13.3261,13.3285,13.3309,13.3333,13.3357,13.3381,13.3405,13.343,13.3454,13.3478,13.3502,13.3526,13.355,13.3574,13.3598,13.3623,13.3647,13.3671,13.3695,13.3719,13.3743,13.3767,13.3791,13.3816,13.384,13.3864,13.3888,13.3912,13.3936,13.396,13.3984,13.4008,13.4032,13.4057,13.4081,13.4105,13.4129,13.4153,13.4177,13.4201,13.4225,13.4249,13.4273,13.4297,13.4322,13.4346,13.437,13.4394,13.4418,13.4442,13.4466,13.449,13.4514,13.4538,13.4562,13.4586,13.461,13.4635,13.4659,13.4683,13.4707,13.4731,13.4755,13.4779,13.4803,13.4827,13.4851,13.4875,13.4899,13.4923,13.4947,13.4971,13.4995,13.5019,13.5043,13.5067,13.5092,13.5116,13.514,13.5164,13.5188,13.5212,13.5236,13.526,13.5284,13.5308,13.5332,13.5356,13.538,13.5404,13.5428,13.5452,13.5476,13.55,13.5524,13.5548,13.5572,13.5596,13.562,13.5644,13.5668,13.5692,13.5716,13.574,13.5764,13.5788,13.5812,13.5836,13.586,13.5884,13.5908,13.5932,13.5956,13.598,13.6004,13.6028,13.6052,13.6076,13.61,13.6124,13.6148,13.6172,13.6196,13.622,13.6244,13.6268,13.6292,13.6316,13.634,13.6364,13.6388,13.6412,13.6436,13.646,13.6484,13.6508,13.6532,13.6556,13.658,13.6604,13.6628,13.6652,13.6676,13.67,13.6724,13.6748,13.6772,13.6796,13.6819,13.6843,13.6867,13.6891,13.6915,13.6939,13.6963,13.6987,13.7011,13.7035,13.7059,13.7083,13.7107,13.7131,13.7155,13.7179,13.7203,13.7227,13.7251,13.7275,13.7298,13.7322,13.7346,13.737,13.7394,13.7418,13.7442,13.7466,13.749,13.7514,13.7538,13.7562,13.7586,13.761,13.7633,13.7657,13.7681,13.7705,13.7729,13.7753,13.7777,13.7801,13.7825,13.7849,13.7873,13.7897,13.7921,13.7944,13.7968,13.7992,13.8016,13.804,13.8064,13.8088,13.8112,13.8136,13.816,13.8184,13.8207,13.8231,13.8255,13.8279,13.8303,13.8327,13.8351,13.8375,13.8399,13.8423,13.8446,13.847,13.8494,13.8518,13.8542,13.8566,13.859,13.8614,13.8638,13.8661,13.8685,13.8709,13.8733,13.8757,13.8781,13.8805,13.8829,13.8853,13.8876,13.89,13.8924,13.8948,13.8972,13.8996,13.902,13.9044,13.9067,13.9091,13.9115,13.9139,13.9163,13.9187,13.9211,13.9235,13.9258,13.9282,13.9306,13.933,13.9354,13.9378,13.9402,13.9425,13.9449,13.9473,13.9497,13.9521,13.9545,13.9569,13.9592,13.9616,13.964,13.9664,13.9688,13.9712,13.9736,13.9759,13.9783,13.9807,13.9831,13.9855,13.9879,13.9903,13.9926,13.995,13.9974,13.9998,14.0022,14.0046,14.007,14.0093,14.0117,14.0141,14.0165,14.0189,14.0213,14.0236,14.026,14.0284,14.0308,14.0332,14.0356,14.0379,14.0403,14.0427,14.0451,14.0475,14.0499,14.0522,14.0546,14.057,14.0594,14.0618,14.0642,14.0665,14.0689,14.0713,14.0737,14.0761,14.0785,14.0808,14.0832,14.0856,14.088,14.0904,14.0927,14.0951,14.0975,14.0999,14.1023,14.1047,14.107,14.1094,14.1118,14.1142,14.1166,14.1189,14.1213,14.1237,14.1261,14.1285,14.1309,14.1332,14.1356,14.138,14.1404,14.1428,14.1451,14.1475,14.1499,14.1523,14.1547,14.157,14.1594,14.1618,14.1642,14.1666,14.1689,14.1713,14.1737,14.1761,14.1785,14.1809,14.1832,14.1856,14.188,14.1904,14.1928,14.1951,14.1975,14.1999,14.2023,14.2046,14.207,14.2094,14.2118,14.2142,14.2165,14.2189,14.2213,14.2237,14.2261,14.2284,14.2308,14.2332,14.2356,14.238,14.2403,14.2427,14.2451,14.2475,14.2499,14.2522,14.2546,14.257,14.2594,14.2617,14.2641,14.2665,14.2689,14.2713,14.2736,14.276,14.2784,14.2808,14.2831,14.2855,14.2879,14.2903,14.2927,14.295,14.2974,14.2998,14.3022,14.3046,14.3069,14.3093,14.3117,14.3141,14.3164,14.3188,14.3212,14.3236,14.326,14.3283,14.3307,14.3331,14.3355,14.3378,14.3402,14.3426,14.345,14.3473,14.3497,14.3521,14.3545,14.3568,14.3592,14.3616,14.364,14.3664,14.3687,14.3711,14.3735,14.3759,14.3782,14.3806,14.383,14.3854,14.3877,14.3901,14.3925,14.3949,14.3972,14.3996,14.402,14.4044,14.4068,14.4091,14.4115,14.4139,14.4163,14.4186,14.421,14.4234,14.4258,14.4281,14.4305,14.4329,14.4353,14.4376,14.44,14.4424,14.4448,14.4471,14.4495,14.4519,14.4543,14.4566,14.459,14.4614,14.4638,14.4661,14.4685,14.4709,14.4733,14.4756,14.478,14.4804,14.4828,14.4851,14.4875,14.4899,14.4923,14.4946,14.497,14.4994,14.5018,14.5041,14.5065,14.5089,14.5113,14.5136,14.516,14.5184,14.5208,14.5231,14.5255,14.5279,14.5303,14.5326,14.535,14.5374,14.5398,14.5421,14.5445,14.5469,14.5493,14.5516,14.554,14.5564,14.5588,14.5611,14.5635,14.5659,14.5683,14.5706,14.573,14.5754,14.5778,14.5801,14.5825,14.5849,14.5872,14.5896,14.592,14.5944,14.5967,14.5991,14.6015,14.6039,14.6062,14.6086,14.611,14.6134,14.6157,14.6181,14.6205,14.6229,14.6252,14.6276,14.63,14.6323,14.6347,14.6371,14.6395,14.6418,14.6442,14.6466,14.649,14.6513,14.6537,14.6561,14.6585,14.6608,14.6632,14.6656,14.668,14.6703,14.6727,14.6751,14.6774,14.6798,14.6822,14.6846,14.6869,14.6893,14.6917,14.6941,14.6964,14.6988,14.7012,14.7035,14.7059,14.7083,14.7107,14.713,14.7154,14.7178,14.7202,14.7225,14.7249,14.7273,14.7297,14.732,14.7344,14.7368,14.7391,14.7415,14.7439,14.7463,14.7486,14.751,14.7534,14.7558,14.7581,14.7605,14.7629,14.7652,14.7676,14.77,14.7724,14.7747,14.7771,14.7795,14.7819,14.7842,14.7866,14.789,14.7913,14.7937,14.7961,14.7985,14.8008,14.8032,14.8056,14.8079,14.8103,14.8127,14.8151,14.8174,14.8198,14.8222,14.8246,14.8269,14.8293,14.8317,14.834,14.8364,14.8388,14.8412,14.8435,14.8459,14.8483,14.8507,14.853,14.8554,14.8578,14.8601,14.8625,14.8649,14.8673,14.8696,14.872,14.8744,14.8767,14.8791,14.8815,14.8839,14.8862,14.8886,14.891,14.8934,14.8957,14.8981,14.9005,14.9028,14.9052,14.9076,14.91,14.9123,14.9147,14.9171,14.9194,14.9218,14.9242,14.9266,14.9289,14.9313,14.9337,14.936,14.9384,14.9408,14.9432,14.9455,14.9479,14.9503,14.9527,14.955,14.9574,14.9598,14.9621,14.9645,14.9669,14.9693,14.9716,14.974,14.9764,14.9787,14.9811,14.9835,14.9859,14.9882,14.9906,14.993,14.9953,14.9977,15.0001,15.0025,15.0048,15.0072,15.0096,15.012,15.0143,15.0167,15.0191,15.0214,15.0238,15.0262,15.0286,15.0309,15.0333,15.0357,15.038,15.0404,15.0428,15.0452,15.0475,15.0499,15.0523,15.0546,15.057,15.0594,15.0618,15.0641,15.0665,15.0689,15.0713,15.0736,15.076,15.0784,15.0807,15.0831,15.0855,15.0879,15.0902,15.0926,15.095,15.0973,15.0997,15.1021,15.1045,15.1068,15.1092,15.1116,15.1139,15.1163,15.1187,15.1211,15.1234,15.1258,15.1282,15.1306,15.1329,15.1353,15.1377,15.14,15.1424,15.1448,15.1472,15.1495,15.1519,15.1543,15.1566,15.159,15.1614,15.1638,15.1661,15.1685,15.1709,15.1732,15.1756,15.178,15.1804,15.1827,15.1851,15.1875,15.1899,15.1922,15.1946,15.197,15.1993,15.2017,15.2041,15.2065,15.2088,15.2112,15.2136,15.2159,15.2183,15.2207,15.2231,15.2254,15.2278,15.2302,15.2326,15.2349,15.2373,15.2397,15.242,15.2444,15.2468,15.2492,15.2515,15.2539,15.2563,15.2586,15.261,15.2634,15.2658,15.2681,15.2705,15.2729,15.2753,15.2776,15.28,15.2824,15.2847,15.2871,15.2895,15.2919,15.2942,15.2966,15.299,15.3013,15.3037,15.3061,15.3085,15.3108,15.3132,15.3156,15.318,15.3203,15.3227,15.3251,15.3274,15.3298,15.3322,15.3346,15.3369,15.3393,15.3417,15.3441,15.3464,15.3488,15.3512,15.3535,15.3559,15.3583,15.3607,15.363,15.3654,15.3678,15.3702,15.3725,15.3749,15.3773,15.3796,15.382,15.3844,15.3868,15.3891,15.3915,15.3939,15.3963,15.3986,15.401,15.4034,15.4057,15.4081,15.4105,15.4129,15.4152,15.4176,15.42,15.4224,15.4247,15.4271,15.4295,15.4318,15.4342,15.4366,15.439,15.4413,15.4437,15.4461,15.4485,15.4508,15.4532,15.4556,15.458,15.4603,15.4627,15.4651,15.4674,15.4698,15.4722,15.4745,15.4769,15.4793,15.4817,15.484,15.4864,15.4888,15.4912,15.4935,15.4959,15.4983,15.5007,15.503,15.5054,15.5078,15.5102,15.5125,15.5149,15.5173,15.5197,15.522,15.5244,15.5268,15.5292,15.5315,15.5339,15.5363,15.5387,15.541,15.5434,15.5458,15.5481,15.5505,15.5529,15.5553,15.5576,15.56,15.5624,15.5648,15.5671,15.5695,15.5719,15.5743,15.5766,15.579,15.5814,15.5837,15.5861,15.5885,15.5909,15.5932,15.5956,15.598,15.6004,15.6027,15.6051,15.6075,15.6099,15.6122,15.6146,15.617,15.6194,15.6217,15.6241,15.6265,15.6289,15.6312,15.6336,15.636,15.6384,15.6407,15.6431,15.6455,15.6478,15.6502,15.6526,15.655,15.6573,15.6597,15.6621,15.6645,15.6668,15.6692,15.6716,15.674,15.6763,15.6787,15.6811,15.6835,15.6858,15.6882,15.6906,15.693,15.6953,15.6977,15.7001,15.7025,15.7048,15.7072,15.7096,15.712,15.7143,15.7167,15.7191,15.7215,15.7238,15.7262,15.7286,15.731,15.7333,15.7357,15.7381,15.7405,15.7428,15.7452,15.7476,15.75,15.7523,15.7547,15.7571,15.7595,15.7618,15.7642,15.7666,15.769,15.7713,15.7737,15.7761,15.7785,15.7808,15.7832,15.7856,15.788,15.7903,15.7927,15.7951,15.7975,15.7998,15.8022,15.8046,15.807,15.8093,15.8117,15.8141,15.8165,15.8189,15.8212,15.8236,15.826,15.8284,15.8307,15.8331,15.8355,15.8379,15.8402,15.8426,15.845,15.8474,15.8497,15.8521,15.8545,15.8569,15.8592,15.8616,15.864,15.8664,15.8687,15.8711,15.8735,15.8759,15.8782,15.8806,15.883,15.8854,15.8878,15.8901,15.8925,15.8949,15.8973,15.8996,15.902,15.9044,15.9068,15.9091,15.9115,15.9139,15.9163,15.9186,15.921,15.9234,15.9258,15.9282,15.9305,15.9329,15.9353,15.9377,15.94,15.9424,15.9448,15.9472,15.9495,15.9519,15.9543,15.9567,15.9591,15.9614,15.9638,15.9662,15.9686,15.9709,15.9733,15.9757,15.9781,15.9804,15.9828,15.9852,15.9876,15.99,15.9923,15.9947,15.9971,15.9995,16.0018,16.0042,16.0066,16.009,16.0113,16.0137,16.0161,16.0185,16.0209,16.0232,16.0256,16.028,16.0304,16.0327,16.0351,16.0375,16.0399,16.0423,16.0446,16.047,16.0494,16.0518,16.0541,16.0565,16.0589,16.0613,16.0637,16.066,16.0684,16.0708,16.0732,16.0755,16.0779,16.0803,16.0827,16.0851,16.0874,16.0898,16.0922,16.0946,16.097,16.0993,16.1017,16.1041,16.1065,16.1088,16.1112,16.1136,16.116,16.1184,16.1207,16.1231,16.1255,16.1279,16.1302,16.1326,16.135,16.1374,16.1398,16.1421,16.1445,16.1469,16.1493,16.1517,16.154,16.1564,16.1588,16.1612,16.1636,16.1659,16.1683,16.1707,16.1731,16.1754,16.1778,16.1802,16.1826,16.185,16.1873,16.1897,16.1921,16.1945,16.1969,16.1992,16.2016,16.204,16.2064,16.2088,16.2111,16.2135],[9.8709,9.8736,9.8763,9.8791,9.8818,9.8845,9.8872,9.8899,9.8926,9.8954,9.8981,9.9008,9.9035,9.9062,9.9089,9.9117,9.9144,9.9171,9.9198,9.9225,9.9252,9.9279,9.9306,9.9333,9.936,9.9388,9.9415,9.9442,9.9469,9.9496,9.9523,9.955,9.9577,9.9604,9.9631,9.9658,9.9685,9.9712,9.9739,9.9766,9.9793,9.982,9.9847,9.9874,9.9901,9.9928,9.9955,9.9982,10.0009,10.0036,10.0063,10.009,10.0117,10.0144,10.0171,10.0198,10.0224,10.0251,10.0278,10.0305,10.0332,10.0359,10.0386,10.0413,10.044,10.0466,10.0493,10.052,10.0547,10.0574,10.0601,10.0627,10.0654,10.0681,10.0708,10.0735,10.0762,10.0788,10.0815,10.0842,10.0869,10.0896,10.0922,10.0949,10.0976,10.1003,10.1029,10.1056,10.1083,10.111,10.1136,10.1163,10.119,10.1216,10.1243,10.127,10.1297,10.1323,10.135,10.1377,10.1403,10.143,10.1457,10.1483,10.151,10.1536,10.1563,10.159,10.1616,10.1643,10.167,10.1696,10.1723,10.1749,10.1776,10.1803,10.1829,10.1856,10.1882,10.1909,10.1935,10.1962,10.1989,10.2015,10.2042,10.2068,10.2095,10.2121,10.2148,10.2174,10.2201,10.2227,10.2254,10.228,10.2307,10.2333,10.236,10.2386,10.2412,10.2439,10.2465,10.2492,10.2518,10.2545,10.2571,10.2598,10.2624,10.265,10.2677,10.2703,10.2729,10.2756,10.2782,10.2809,10.2835,10.2861,10.2888,10.2914,10.294,10.2967,10.2993,10.3019,10.3046,10.3072,10.3098,10.3125,10.3151,10.3177,10.3203,10.323,10.3256,10.3282,10.3308,10.3335,10.3361,10.3387,10.3413,10.344,10.3466,10.3492,10.3518,10.3544,10.3571,10.3597,10.3623,10.3649,10.3675,10.3702,10.3728,10.3754,10.378,10.3806,10.3832,10.3858,10.3885,10.3911,10.3937,10.3963,10.3989,10.4015,10.4041,10.4067,10.4093,10.4119,10.4145,10.4171,10.4198,10.4224,10.425,10.4276,10.4302,10.4328,10.4354,10.438,10.4406,10.4432,10.4458,10.4484,10.451,10.4536,10.4562,10.4588,10.4613,10.4639,10.4665,10.4691,10.4717,10.4743,10.4769,10.4795,10.4821,10.4847,10.4873,10.4899,10.4924,10.495,10.4976,10.5002,10.5028,10.5054,10.508,10.5105,10.5131,10.5157,10.5183,10.5209,10.5235,10.526,10.5286,10.5312,10.5338,10.5364,10.5389,10.5415,10.5441,10.5467,10.5492,10.5518,10.5544,10.557,10.5595,10.5621,10.5647,10.5672,10.5698,10.5724,10.5749,10.5775,10.5801,10.5826,10.5852,10.5878,10.5903,10.5929,10.5955,10.598,10.6006,10.6032,10.6057,10.6083,10.6108,10.6134,10.616,10.6185,10.6211,10.6236,10.6262,10.6287,10.6313,10.6339,10.6364,10.639,10.6415,10.6441,10.6466,10.6492,10.6517,10.6543,10.6568,10.6594,10.6619,10.6645,10.667,10.6696,10.6721,10.6746,10.6772,10.6797,10.6823,10.6848,10.6874,10.6899,10.6924,10.695,10.6975,10.7001,10.7026,10.7051,10.7077,10.7102,10.7127,10.7153,10.7178,10.7203,10.7229,10.7254,10.7279,10.7305,10.733,10.7355,10.7381,10.7406,10.7431,10.7456,10.7482,10.7507,10.7532,10.7557,10.7583,10.7608,10.7633,10.7658,10.7684,10.7709,10.7734,10.7759,10.7784,10.781,10.7835,10.786,10.7885,10.791,10.7936,10.7961,10.7986,10.8011,10.8036,10.8061,10.8086,10.8111,10.8137,10.8162,10.8187,10.8212,10.8237,10.8262,10.8287,10.8312,10.8337,10.8362,10.8387,10.8412,10.8437,10.8462,10.8487,10.8512,10.8538,10.8563,10.8588,10.8613,10.8637,10.8662,10.8687,10.8712,10.8737,10.8762,10.8787,10.8812,10.8837,10.8862,10.8887,10.8912,10.8937,10.8962,10.8987,10.9012,10.9036,10.9061,10.9086,10.9111,10.9136,10.9161,10.9186,10.9211,10.9235,10.926,10.9285,10.931,10.9335,10.936,10.9384,10.9409,10.9434,10.9459,10.9483,10.9508,10.9533,10.9558,10.9583,10.9607,10.9632,10.9657,10.9682,10.9706,10.9731,10.9756,10.978,10.9805,10.983,10.9855,10.9879,10.9904,10.9929,10.9953,10.9978,11.0003,11.0027,11.0052,11.0076,11.0101,11.0126,11.015,11.0175,11.02,11.0224,11.0249,11.0273,11.0298,11.0323,11.0347,11.0372,11.0396,11.0421,11.0445,11.047,11.0494,11.0519,11.0543,11.0568,11.0593,11.0617,11.0642,11.0666,11.0691,11.0715,11.0739,11.0764,11.0788,11.0813,11.0837,11.0862,11.0886,11.0911,11.0935,11.096,11.0984,11.1008,11.1033,11.1057,11.1082,11.1106,11.113,11.1155,11.1179,11.1203,11.1228,11.1252,11.1277,11.1301,11.1325,11.135,11.1374,11.1398,11.1423,11.1447,11.1471,11.1495,11.152,11.1544,11.1568,11.1593,11.1617,11.1641,11.1665,11.169,11.1714,11.1738,11.1762,11.1787,11.1811,11.1835,11.1859,11.1883,11.1908,11.1932,11.1956,11.198,11.2004,11.2029,11.2053,11.2077,11.2101,11.2125,11.2149,11.2173,11.2198,11.2222,11.2246,11.227,11.2294,11.2318,11.2342,11.2366,11.239,11.2415,11.2439,11.2463,11.2487,11.2511,11.2535,11.2559,11.2583,11.2607,11.2631,11.2655,11.2679,11.2703,11.2727,11.2751,11.2775,11.2799,11.2823,11.2847,11.2871,11.2895,11.2919,11.2943,11.2967,11.2991,11.3015,11.3039,11.3063,11.3087,11.3111,11.3134,11.3158,11.3182,11.3206,11.323,11.3254,11.3278,11.3302,11.3326,11.3349,11.3373,11.3397,11.3421,11.3445,11.3469,11.3493,11.3516,11.354,11.3564,11.3588,11.3612,11.3635,11.3659,11.3683,11.3707,11.3731,11.3754,11.3778,11.3802,11.3826,11.3849,11.3873,11.3897,11.3921,11.3944,11.3968,11.3992,11.4015,11.4039,11.4063,11.4087,11.411,11.4134,11.4158,11.4181,11.4205,11.4229,11.4252,11.4276,11.43,11.4323,11.4347,11.4371,11.4394,11.4418,11.4441,11.4465,11.4489,11.4512,11.4536,11.456,11.4583,11.4607,11.463,11.4654,11.4677,11.4701,11.4725,11.4748,11.4772,11.4795,11.4819,11.4842,11.4866,11.4889,11.4913,11.4936,11.496,11.4983,11.5007,11.503,11.5054,11.5077,11.5101,11.5124,11.5148,11.5171,11.5195,11.5218,11.5242,11.5265,11.5288,11.5312,11.5335,11.5359,11.5382,11.5406,11.5429,11.5452,11.5476,11.5499,11.5522,11.5546,11.5569,11.5593,11.5616,11.5639,11.5663,11.5686,11.5709,11.5733,11.5756,11.5779,11.5803,11.5826,11.5849,11.5873,11.5896,11.5919,11.5943,11.5966,11.5989,11.6012,11.6036,11.6059,11.6082,11.6106,11.6129,11.6152,11.6175,11.6199,11.6222,11.6245,11.6268,11.6291,11.6315,11.6338,11.6361,11.6384,11.6408,11.6431,11.6454,11.6477,11.65,11.6523,11.6547,11.657,11.6593,11.6616,11.6639,11.6662,11.6686,11.6709,11.6732,11.6755,11.6778,11.6801,11.6824,11.6847,11.6871,11.6894,11.6917,11.694,11.6963,11.6986,11.7009,11.7032,11.7055,11.7078,11.7101,11.7124,11.7148,11.7171,11.7194,11.7217,11.724,11.7263,11.7286,11.7309,11.7332,11.7355,11.7378,11.7401,11.7424,11.7447,11.747,11.7493,11.7516,11.7539,11.7562,11.7585,11.7608,11.7631,11.7654,11.7676,11.7699,11.7722,11.7745,11.7768,11.7791,11.7814,11.7837,11.786,11.7883,11.7906,11.7929,11.7951,11.7974,11.7997,11.802,11.8043,11.8066,11.8089,11.8112,11.8134,11.8157,11.818,11.8203,11.8226,11.8249,11.8272,11.8294,11.8317,11.834,11.8363,11.8386,11.8408,11.8431,11.8454,11.8477,11.85,11.8522,11.8545,11.8568,11.8591,11.8614,11.8636,11.8659,11.8682,11.8705,11.8727,11.875,11.8773,11.8796,11.8818,11.8841,11.8864,11.8886,11.8909,11.8932,11.8955,11.8977,11.9,11.9023,11.9045,11.9068,11.9091,11.9113,11.9136,11.9159,11.9181,11.9204,11.9227,11.9249,11.9272,11.9295,11.9317,11.934,11.9363,11.9385,11.9408,11.9431,11.9453,11.9476,11.9498,11.9521,11.9544,11.9566,11.9589,11.9611,11.9634,11.9657,11.9679,11.9702,11.9724,11.9747,11.9769,11.9792,11.9815,11.9837,11.986,11.9882,11.9905,11.9927,11.995,11.9972,11.9995,12.0017,12.004,12.0062,12.0085,12.0107,12.013,12.0152,12.0175,12.0197,12.022,12.0242,12.0265,12.0287,12.031,12.0332,12.0355,12.0377,12.04,12.0422,12.0445,12.0467,12.0489,12.0512,12.0534,12.0557,12.0579,12.0602,12.0624,12.0646,12.0669,12.0691,12.0714,12.0736,12.0758,12.0781,12.0803,12.0826,12.0848,12.087,12.0893,12.0915,12.0937,12.096,12.0982,12.1005,12.1027,12.1049,12.1072,12.1094,12.1116,12.1139,12.1161,12.1183,12.1206,12.1228,12.125,12.1273,12.1295,12.1317,12.1339,12.1362,12.1384,12.1406,12.1429,12.1451,12.1473,12.1495,12.1518,12.154,12.1562,12.1585,12.1607,12.1629,12.1651,12.1674,12.1696,12.1718,12.174,12.1763,12.1785,12.1807,12.1829,12.1851,12.1874,12.1896,12.1918,12.194,12.1963,12.1985,12.2007,12.2029,12.2051,12.2074,12.2096,12.2118,12.214,12.2162,12.2184,12.2207,12.2229,12.2251,12.2273,12.2295,12.2317,12.234,12.2362,12.2384,12.2406,12.2428,12.245,12.2472,12.2495,12.2517,12.2539,12.2561,12.2583,12.2605,12.2627,12.2649,12.2671,12.2694,12.2716,12.2738,12.276,12.2782,12.2804,12.2826,12.2848,12.287,12.2892,12.2914,12.2936,12.2959,12.2981,12.3003,12.3025,12.3047,12.3069,12.3091,12.3113,12.3135,12.3157,12.3179,12.3201,12.3223,12.3245,12.3267,12.3289,12.3311,12.3333,12.3355,12.3377,12.3399,12.3421,12.3443,12.3465,12.3487,12.3509,12.3531,12.3553,12.3575,12.3597,12.3619,12.3641,12.3663,12.3685,12.3707,12.3729,12.3751,12.3773,12.3795,12.3817,12.3839,12.386,12.3882,12.3904,12.3926,12.3948,12.397,12.3992,12.4014,12.4036,12.4058,12.408,12.4102,12.4123,12.4145,12.4167,12.4189,12.4211,12.4233,12.4255,12.4277,12.4299,12.432,12.4342,12.4364,12.4386,12.4408,12.443,12.4452,12.4474,12.4495,12.4517,12.4539,12.4561,12.4583,12.4605,12.4627,12.4648,12.467,12.4692,12.4714,12.4736,12.4758,12.4779,12.4801,12.4823,12.4845,12.4867,12.4888,12.491,12.4932,12.4954,12.4976,12.4997,12.5019,12.5041,12.5063,12.5085,12.5106,12.5128,12.515,12.5172,12.5193,12.5215,12.5237,12.5259,12.528,12.5302,12.5324,12.5346,12.5368,12.5389,12.5411,12.5433,12.5454,12.5476,12.5498,12.552,12.5541,12.5563,12.5585,12.5607,12.5628,12.565,12.5672,12.5693,12.5715,12.5737,12.5759,12.578,12.5802,12.5824,12.5845,12.5867,12.5889,12.591,12.5932,12.5954,12.5976,12.5997,12.6019,12.6041,12.6062,12.6084,12.6106,12.6127,12.6149,12.6171,12.6192,12.6214,12.6236,12.6257,12.6279,12.63,12.6322,12.6344,12.6365,12.6387,12.6409,12.643,12.6452,12.6474,12.6495,12.6517,12.6538,12.656,12.6582,12.6603,12.6625,12.6646,12.6668,12.669,12.6711,12.6733,12.6754,12.6776,12.6798,12.6819,12.6841,12.6862,12.6884,12.6906,12.6927,12.6949,12.697,12.6992,12.7013,12.7035,12.7057,12.7078,12.71,12.7121,12.7143,12.7164,12.7186,12.7207,12.7229,12.7251,12.7272,12.7294,12.7315,12.7337,12.7358,12.738,12.7401,12.7423,12.7444,12.7466,12.7487,12.7509,12.753,12.7552,12.7574,12.7595,12.7617,12.7638,12.766,12.7681,12.7703,12.7724,12.7746,12.7767,12.7789,12.781,12.7832,12.7853,12.7874,12.7896,12.7917,12.7939,12.796,12.7982,12.8003,12.8025,12.8046,12.8068,12.8089,12.8111,12.8132,12.8154,12.8175,12.8197,12.8218,12.8239,12.8261,12.8282,12.8304,12.8325,12.8347,12.8368,12.839,12.8411,12.8432,12.8454,12.8475,12.8497,12.8518,12.854,12.8561,12.8582,12.8604,12.8625,12.8647,12.8668,12.8689,12.8711,12.8732,12.8754,12.8775,12.8796,12.8818,12.8839,12.8861,12.8882,12.8903,12.8925,12.8946,12.8968,12.8989,12.901,12.9032,12.9053,12.9075,12.9096,12.9117,12.9139,12.916,12.9181,12.9203,12.9224,12.9245,12.9267,12.9288,12.931,12.9331,12.9352,12.9374,12.9395,12.9416,12.9438,12.9459,12.948,12.9502,12.9523,12.9544,12.9566,12.9587,12.9608,12.963,12.9651,12.9672,12.9694,12.9715,12.9736,12.9758,12.9779,12.98,12.9822,12.9843,12.9864,12.9886,12.9907,12.9928,12.9949,12.9971,12.9992,13.0013,13.0035,13.0056,13.0077,13.0099,13.012,13.0141,13.0162,13.0184,13.0205,13.0226,13.0248,13.0269,13.029,13.0311,13.0333,13.0354,13.0375,13.0396,13.0418,13.0439,13.046,13.0482,13.0503,13.0524,13.0545,13.0567,13.0588,13.0609,13.063,13.0652,13.0673,13.0694,13.0715,13.0737,13.0758,13.0779,13.08,13.0822,13.0843,13.0864,13.0885,13.0906,13.0928,13.0949,13.097,13.0991,13.1013,13.1034,13.1055,13.1076,13.1098,13.1119,13.114,13.1161,13.1182,13.1204,13.1225,13.1246,13.1267,13.1288,13.131,13.1331,13.1352,13.1373,13.1394,13.1416,13.1437,13.1458,13.1479,13.15,13.1522,13.1543,13.1564,13.1585,13.1606,13.1628,13.1649,13.167,13.1691,13.1712,13.1733,13.1755,13.1776,13.1797,13.1818,13.1839,13.186,13.1882,13.1903,13.1924,13.1945,13.1966,13.1987,13.2009,13.203,13.2051,13.2072,13.2093,13.2114,13.2136,13.2157,13.2178,13.2199,13.222,13.2241,13.2262,13.2284,13.2305,13.2326,13.2347,13.2368,13.2389,13.241,13.2431,13.2453,13.2474,13.2495,13.2516,13.2537,13.2558,13.2579,13.2601,13.2622,13.2643,13.2664,13.2685,13.2706,13.2727,13.2748,13.2769,13.2791,13.2812,13.2833,13.2854,13.2875,13.2896,13.2917,13.2938,13.2959,13.298,13.3002,13.3023,13.3044,13.3065,13.3086,13.3107,13.3128,13.3149,13.317,13.3191,13.3212,13.3234,13.3255,13.3276,13.3297,13.3318,13.3339,13.336,13.3381,13.3402,13.3423,13.3444,13.3465,13.3486,13.3508,13.3529,13.355,13.3571,13.3592,13.3613,13.3634,13.3655,13.3676,13.3697,13.3718,13.3739,13.376,13.3781,13.3802,13.3823,13.3845,13.3866,13.3887,13.3908,13.3929,13.395,13.3971,13.3992,13.4013,13.4034,13.4055,13.4076,13.4097,13.4118,13.4139,13.416,13.4181,13.4202,13.4223,13.4244,13.4265,13.4286,13.4307,13.4328,13.4349,13.437,13.4391,13.4412,13.4433,13.4454,13.4476,13.4497,13.4518,13.4539,13.456,13.4581,13.4602,13.4623,13.4644,13.4665,13.4686,13.4707,13.4728,13.4749,13.477,13.4791,13.4812,13.4833,13.4854,13.4875,13.4896,13.4917,13.4938,13.4959,13.498,13.5001,13.5022,13.5043,13.5064,13.5085,13.5106,13.5127,13.5148,13.5169,13.519,13.5211,13.5232,13.5252,13.5273,13.5294,13.5315,13.5336,13.5357,13.5378,13.5399,13.542,13.5441,13.5462,13.5483,13.5504,13.5525,13.5546,13.5567,13.5588,13.5609,13.563,13.5651,13.5672,13.5693,13.5714,13.5735,13.5756,13.5777,13.5798,13.5819,13.584,13.5861,13.5881,13.5902,13.5923,13.5944,13.5965,13.5986,13.6007,13.6028,13.6049,13.607,13.6091,13.6112,13.6133,13.6154,13.6175,13.6196,13.6217,13.6238,13.6259,13.6279,13.63,13.6321,13.6342,13.6363,13.6384,13.6405,13.6426,13.6447,13.6468,13.6489,13.651,13.6531,13.6552,13.6572,13.6593,13.6614,13.6635,13.6656,13.6677,13.6698,13.6719,13.674,13.6761,13.6782,13.6803,13.6824,13.6844,13.6865,13.6886,13.6907,13.6928,13.6949,13.697,13.6991,13.7012,13.7033,13.7054,13.7074,13.7095,13.7116,13.7137,13.7158,13.7179,13.72,13.7221,13.7242,13.7263,13.7283,13.7304,13.7325,13.7346,13.7367,13.7388,13.7409,13.743,13.7451,13.7472,13.7492,13.7513,13.7534,13.7555,13.7576,13.7597,13.7618,13.7639,13.766,13.768,13.7701,13.7722,13.7743,13.7764,13.7785,13.7806,13.7827,13.7847,13.7868,13.7889,13.791,13.7931,13.7952,13.7973,13.7994,13.8014,13.8035,13.8056,13.8077,13.8098,13.8119,13.814,13.8161,13.8181,13.8202,13.8223,13.8244,13.8265,13.8286,13.8307,13.8327,13.8348,13.8369,13.839,13.8411,13.8432,13.8453,13.8473,13.8494,13.8515,13.8536,13.8557,13.8578,13.8599,13.8619,13.864,13.8661,13.8682,13.8703,13.8724,13.8745,13.8765,13.8786,13.8807,13.8828,13.8849,13.887,13.8891,13.8911,13.8932,13.8953,13.8974,13.8995,13.9016,13.9036,13.9057,13.9078,13.9099,13.912,13.9141,13.9161,13.9182,13.9203,13.9224,13.9245,13.9266,13.9286,13.9307,13.9328,13.9349,13.937,13.9391,13.9411,13.9432,13.9453,13.9474,13.9495,13.9516,13.9536,13.9557,13.9578,13.9599,13.962,13.9641,13.9661,13.9682,13.9703,13.9724,13.9745,13.9766,13.9786,13.9807,13.9828,13.9849,13.987,13.989,13.9911,13.9932,13.9953,13.9974,13.9995,14.0015,14.0036,14.0057,14.0078,14.0099,14.0119,14.014,14.0161,14.0182,14.0203,14.0223,14.0244,14.0265,14.0286,14.0307,14.0327,14.0348,14.0369,14.039,14.0411,14.0431,14.0452,14.0473,14.0494,14.0515,14.0536,14.0556,14.0577,14.0598,14.0619,14.064,14.066,14.0681,14.0702,14.0723,14.0743,14.0764,14.0785,14.0806,14.0827,14.0847,14.0868,14.0889,14.091,14.0931,14.0951,14.0972,14.0993,14.1014,14.1035,14.1055,14.1076,14.1097,14.1118,14.1139,14.1159,14.118,14.1201,14.1222,14.1242,14.1263,14.1284,14.1305,14.1326,14.1346,14.1367,14.1388,14.1409,14.143,14.145,14.1471,14.1492,14.1513,14.1533,14.1554,14.1575,14.1596,14.1617,14.1637,14.1658,14.1679,14.17,14.172,14.1741,14.1762,14.1783,14.1803,14.1824,14.1845,14.1866,14.1887,14.1907,14.1928,14.1949,14.197,14.199,14.2011,14.2032,14.2053,14.2074,14.2094,14.2115,14.2136,14.2157,14.2177,14.2198,14.2219,14.224,14.226,14.2281,14.2302,14.2323,14.2343,14.2364,14.2385,14.2406,14.2427,14.2447,14.2468,14.2489,14.251,14.253,14.2551,14.2572,14.2593,14.2613,14.2634,14.2655,14.2676,14.2696,14.2717,14.2738,14.2759,14.2779,14.28,14.2821,14.2842,14.2862,14.2883,14.2904,14.2925,14.2945,14.2966,14.2987,14.3008,14.3028,14.3049,14.307,14.3091,14.3111,14.3132,14.3153,14.3174,14.3194,14.3215,14.3236,14.3257,14.3277,14.3298,14.3319,14.334,14.336,14.3381,14.3402,14.3423,14.3443,14.3464,14.3485,14.3506,14.3526,14.3547,14.3568,14.3589,14.3609,14.363,14.3651,14.3671,14.3692,14.3713,14.3734,14.3754,14.3775,14.3796,14.3817,14.3837,14.3858,14.3879,14.39,14.392,14.3941,14.3962,14.3983,14.4003,14.4024,14.4045,14.4066,14.4086,14.4107,14.4128,14.4148,14.4169,14.419,14.4211,14.4231,14.4252,14.4273,14.4294,14.4314,14.4335,14.4356,14.4376,14.4397,14.4418,14.4439,14.4459,14.448,14.4501,14.4522,14.4542,14.4563,14.4584,14.4604,14.4625,14.4646,14.4667,14.4687,14.4708,14.4729,14.475,14.477,14.4791,14.4812,14.4832,14.4853,14.4874,14.4895,14.4915,14.4936,14.4957,14.4978,14.4998,14.5019,14.504,14.506,14.5081,14.5102,14.5123,14.5143,14.5164,14.5185,14.5205,14.5226,14.5247,14.5268,14.5288,14.5309,14.533,14.535,14.5371,14.5392,14.5413,14.5433,14.5454,14.5475,14.5495,14.5516,14.5537,14.5558,14.5578,14.5599,14.562,14.564,14.5661,14.5682,14.5703,14.5723,14.5744,14.5765,14.5785,14.5806,14.5827,14.5848,14.5868,14.5889,14.591,14.593,14.5951,14.5972,14.5993,14.6013,14.6034,14.6055,14.6075,14.6096,14.6117,14.6138,14.6158,14.6179,14.62,14.622,14.6241,14.6262,14.6282,14.6303,14.6324,14.6345,14.6365,14.6386,14.6407,14.6427,14.6448,14.6469,14.649,14.651,14.6531,14.6552,14.6572,14.6593,14.6614,14.6634,14.6655,14.6676,14.6697,14.6717,14.6738,14.6759,14.6779,14.68,14.6821,14.6841,14.6862,14.6883,14.6904,14.6924,14.6945,14.6966,14.6986,14.7007,14.7028,14.7048,14.7069,14.709,14.7111,14.7131,14.7152,14.7173,14.7193,14.7214,14.7235,14.7255,14.7276,14.7297,14.7318,14.7338,14.7359,14.738,14.74,14.7421,14.7442,14.7462,14.7483,14.7504,14.7524,14.7545,14.7566,14.7587,14.7607,14.7628,14.7649,14.7669,14.769,14.7711,14.7731,14.7752,14.7773,14.7794,14.7814,14.7835,14.7856,14.7876,14.7897,14.7918,14.7938,14.7959,14.798,14.8,14.8021,14.8042,14.8063,14.8083,14.8104,14.8125,14.8145,14.8166,14.8187,14.8207,14.8228,14.8249,14.8269,14.829,14.8311,14.8331,14.8352,14.8373,14.8394,14.8414,14.8435,14.8456,14.8476,14.8497,14.8518,14.8538,14.8559,14.858,14.86,14.8621,14.8642,14.8662,14.8683,14.8704,14.8725,14.8745,14.8766,14.8787,14.8807,14.8828,14.8849,14.8869,14.889,14.8911,14.8931,14.8952,14.8973,14.8993,14.9014,14.9035,14.9056,14.9076,14.9097,14.9118,14.9138,14.9159,14.918,14.92,14.9221,14.9242,14.9262,14.9283,14.9304,14.9324,14.9345,14.9366,14.9386,14.9407,14.9428,14.9448,14.9469,14.949,14.9511,14.9531,14.9552,14.9573,14.9593,14.9614,14.9635,14.9655,14.9676,14.9697,14.9717,14.9738,14.9759,14.9779,14.98,14.9821,14.9841,14.9862,14.9883,14.9903,14.9924,14.9945,14.9966,14.9986,15.0007,15.0028,15.0048,15.0069,15.009,15.011,15.0131,15.0152,15.0172,15.0193,15.0214,15.0234,15.0255,15.0276,15.0296,15.0317,15.0338,15.0358,15.0379,15.04,15.042,15.0441,15.0462,15.0482],[11.2004,11.2032,11.2059,11.2087,11.2115,11.2143,11.2171,11.2198,11.2226,11.2254,11.2282,11.231,11.2337,11.2365,11.2393,11.2421,11.2449,11.2476,11.2504,11.2532,11.256,11.2588,11.2616,11.2643,11.2671,11.2699,11.2727,11.2755,11.2782,11.281,11.2838,11.2866,11.2894,11.2921,11.2949,11.2977,11.3005,11.3033,11.306,11.3088,11.3116,11.3144,11.3172,11.3199,11.3227,11.3255,11.3283,11.3311,11.3338,11.3366,11.3394,11.3422,11.345,11.3477,11.3505,11.3533,11.3561,11.3589,11.3616,11.3644,11.3672,11.37,11.3728,11.3755,11.3783,11.3811,11.3839,11.3867,11.3894,11.3922,11.395,11.3978,11.4005,11.4033,11.4061,11.4089,11.4117,11.4144,11.4172,11.42,11.4228,11.4256,11.4283,11.4311,11.4339,11.4367,11.4394,11.4422,11.445,11.4478,11.4506,11.4533,11.4561,11.4589,11.4617,11.4644,11.4672,11.47,11.4728,11.4755,11.4783,11.4811,11.4839,11.4867,11.4894,11.4922,11.495,11.4978,11.5005,11.5033,11.5061,11.5089,11.5116,11.5144,11.5172,11.52,11.5227,11.5255,11.5283,11.5311,11.5338,11.5366,11.5394,11.5422,11.5449,11.5477,11.5505,11.5533,11.556,11.5588,11.5616,11.5644,11.5671,11.5699,11.5727,11.5755,11.5782,11.581,11.5838,11.5866,11.5893,11.5921,11.5949,11.5977,11.6004,11.6032,11.606,11.6087,11.6115,11.6143,11.6171,11.6198,11.6226,11.6254,11.6282,11.6309,11.6337,11.6365,11.6392,11.642,11.6448,11.6476,11.6503,11.6531,11.6559,11.6586,11.6614,11.6642,11.667,11.6697,11.6725,11.6753,11.678,11.6808,11.6836,11.6863,11.6891,11.6919,11.6947,11.6974,11.7002,11.703,11.7057,11.7085,11.7113,11.714,11.7168,11.7196,11.7223,11.7251,11.7279,11.7306,11.7334,11.7362,11.739,11.7417,11.7445,11.7473,11.75,11.7528,11.7556,11.7583,11.7611,11.7639,11.7666,11.7694,11.7722,11.7749,11.7777,11.7805,11.7832,11.786,11.7887,11.7915,11.7943,11.797,11.7998,11.8026,11.8053,11.8081,11.8109,11.8136,11.8164,11.8192,11.8219,11.8247,11.8275,11.8302,11.833,11.8357,11.8385,11.8413,11.844,11.8468,11.8496,11.8523,11.8551,11.8578,11.8606,11.8634,11.8661,11.8689,11.8717,11.8744,11.8772,11.8799,11.8827,11.8855,11.8882,11.891,11.8937,11.8965,11.8993,11.902,11.9048,11.9075,11.9103,11.9131,11.9158,11.9186,11.9213,11.9241,11.9268,11.9296,11.9324,11.9351,11.9379,11.9406,11.9434,11.9462,11.9489,11.9517,11.9544,11.9572,11.9599,11.9627,11.9655,11.9682,11.971,11.9737,11.9765,11.9792,11.982,11.9847,11.9875,11.9903,11.993,11.9958,11.9985,12.0013,12.004,12.0068,12.0095,12.0123,12.015,12.0178,12.0206,12.0233,12.0261,12.0288,12.0316,12.0343,12.0371,12.0398,12.0426,12.0453,12.0481,12.0508,12.0536,12.0563,12.0591,12.0618,12.0646,12.0673,12.0701,12.0728,12.0756,12.0783,12.0811,12.0838,12.0866,12.0893,12.0921,12.0948,12.0976,12.1003,12.1031,12.1058,12.1086,12.1113,12.1141,12.1168,12.1196,12.1223,12.1251,12.1278,12.1306,12.1333,12.1361,12.1388,12.1415,12.1443,12.147,12.1498,12.1525,12.1553,12.158,12.1608,12.1635,12.1663,12.169,12.1717,12.1745,12.1772,12.18,12.1827,12.1855,12.1882,12.191,12.1937,12.1964,12.1992,12.2019,12.2047,12.2074,12.2101,12.2129,12.2156,12.2184,12.2211,12.2239,12.2266,12.2293,12.2321,12.2348,12.2376,12.2403,12.243,12.2458,12.2485,12.2513,12.254,12.2567,12.2595,12.2622,12.265,12.2677,12.2704,12.2732,12.2759,12.2786,12.2814,12.2841,12.2868,12.2896,12.2923,12.2951,12.2978,12.3005,12.3033,12.306,12.3087,12.3115,12.3142,12.317,12.3197,12.3224,12.3252,12.3279,12.3306,12.3334,12.3361,12.3388,12.3416,12.3443,12.347,12.3498,12.3525,12.3552,12.358,12.3607,12.3634,12.3662,12.3689,12.3716,12.3743,12.3771,12.3798,12.3826,12.3853,12.388,12.3907,12.3935,12.3962,12.3989,12.4017,12.4044,12.4071,12.4099,12.4126,12.4153,12.418,12.4208,12.4235,12.4262,12.429,12.4317,12.4344,12.4371,12.4399,12.4426,12.4453,12.448,12.4508,12.4535,12.4562,12.459,12.4617,12.4644,12.4671,12.4699,12.4726,12.4753,12.478,12.4808,12.4835,12.4862,12.4889,12.4917,12.4944,12.4971,12.4998,12.5025,12.5053,12.508,12.5107,12.5134,12.5162,12.5189,12.5216,12.5243,12.527,12.5298,12.5325,12.5352,12.5379,12.5407,12.5434,12.5461,12.5488,12.5515,12.5543,12.557,12.5597,12.5624,12.5651,12.5679,12.5706,12.5733,12.576,12.5787,12.5814,12.5842,12.5869,12.5896,12.5923,12.595,12.5978,12.6005,12.6032,12.6059,12.6086,12.6113,12.6141,12.6168,12.6195,12.6222,12.6249,12.6276,12.6303,12.6331,12.6358,12.6385,12.6412,12.6439,12.6466,12.6493,12.6521,12.6548,12.6575,12.6602,12.6629,12.6656,12.6683,12.671,12.6738,12.6765,12.6792,12.6819,12.6846,12.6873,12.69,12.6927,12.6955,12.6982,12.7009,12.7036,12.7063,12.709,12.7117,12.7144,12.7171,12.7198,12.7226,12.7253,12.7279,12.7307,12.7334,12.7361,12.7388,12.7415,12.7442,12.7469,12.7496,12.7524,12.7551,12.7578,12.7605,12.7632,12.7659,12.7686,12.7713,12.774,12.7767,12.7794,12.7821,12.7848,12.7875,12.7902,12.7929,12.7956,12.7983,12.801,12.8037,12.8065,12.8092,12.8119,12.8146,12.8173,12.82,12.8227,12.8254,12.8281,12.8308,12.8335,12.8362,12.8389,12.8416,12.8443,12.847,12.8497,12.8524,12.8551,12.8578,12.8605,12.8632,12.8659,12.8686,12.8713,12.874,12.8767,12.8794,12.8821,12.8848,12.8875,12.8902,12.8929,12.8956,12.8983,12.901,12.9037,12.9064,12.9091,12.9118,12.9145,12.9172,12.9199,12.9226,12.9253,12.928,12.9307,12.9333,12.936,12.9387,12.9414,12.9441,12.9468,12.9495,12.9522,12.9549,12.9576,12.9603,12.963,12.9657,12.9684,12.9711,12.9738,12.9765,12.9792,12.9819,12.9845,12.9872,12.9899,12.9926,12.9953,12.998,13.0007,13.0034,13.0061,13.0088,13.0115,13.0142,13.0169,13.0195,13.0222,13.0249,13.0276,13.0303,13.033,13.0357,13.0384,13.0411,13.0438,13.0464,13.0491,13.0518,13.0545,13.0572,13.0599,13.0626,13.0653,13.068,13.0706,13.0733,13.076,13.0787,13.0814,13.0841,13.0868,13.0895,13.0922,13.0948,13.0975,13.1002,13.1029,13.1056,13.1083,13.111,13.1136,13.1163,13.119,13.1217,13.1244,13.1271,13.1298,13.1324,13.1351,13.1378,13.1405,13.1432,13.1459,13.1485,13.1512,13.1539,13.1566,13.1593,13.162,13.1647,13.1673,13.17,13.1727,13.1754,13.1781,13.1807,13.1834,13.1861,13.1888,13.1915,13.1942,13.1968,13.1995,13.2022,13.2049,13.2076,13.2102,13.2129,13.2156,13.2183,13.221,13.2236,13.2263,13.229,13.2317,13.2344,13.237,13.2397,13.2424,13.2451,13.2478,13.2504,13.2531,13.2558,13.2585,13.2612,13.2638,13.2665,13.2692,13.2719,13.2746,13.2772,13.2799,13.2826,13.2853,13.2879,13.2906,13.2933,13.296,13.2986,13.3013,13.304,13.3067,13.3094,13.312,13.3147,13.3174,13.3201,13.3227,13.3254,13.3281,13.3308,13.3334,13.3361,13.3388,13.3415,13.3441,13.3468,13.3495,13.3522,13.3548,13.3575,13.3602,13.3628,13.3655,13.3682,13.3709,13.3735,13.3762,13.3789,13.3816,13.3842,13.3869,13.3896,13.3923,13.3949,13.3976,13.4003,13.4029,13.4056,13.4083,13.411,13.4136,13.4163,13.419,13.4216,13.4243,13.427,13.4297,13.4323,13.435,13.4377,13.4403,13.443,13.4457,13.4483,13.451,13.4537,13.4564,13.459,13.4617,13.4644,13.467,13.4697,13.4724,13.475,13.4777,13.4804,13.483,13.4857,13.4884,13.4911,13.4937,13.4964,13.4991,13.5017,13.5044,13.5071,13.5097,13.5124,13.5151,13.5177,13.5204,13.5231,13.5257,13.5284,13.5311,13.5337,13.5364,13.5391,13.5417,13.5444,13.5471,13.5497,13.5524,13.5551,13.5577,13.5604,13.5631,13.5657,13.5684,13.5711,13.5737,13.5764,13.579,13.5817,13.5844,13.587,13.5897,13.5924,13.595,13.5977,13.6004,13.603,13.6057,13.6084,13.611,13.6137,13.6163,13.619,13.6217,13.6243,13.627,13.6297,13.6323,13.635,13.6376,13.6403,13.643,13.6456,13.6483,13.651,13.6536,13.6563,13.6589,13.6616,13.6643,13.6669,13.6696,13.6723,13.6749,13.6776,13.6802,13.6829,13.6856,13.6882,13.6909,13.6935,13.6962,13.6989,13.7015,13.7042,13.7068,13.7095,13.7122,13.7148,13.7175,13.7202,13.7228,13.7255,13.7281,13.7308,13.7335,13.7361,13.7388,13.7414,13.7441,13.7467,13.7494,13.7521,13.7547,13.7574,13.76,13.7627,13.7654,13.768,13.7707,13.7733,13.776,13.7787,13.7813,13.784,13.7866,13.7893,13.7919,13.7946,13.7973,13.7999,13.8026,13.8052,13.8079,13.8105,13.8132,13.8159,13.8185,13.8212,13.8238,13.8265,13.8291,13.8318,13.8345,13.8371,13.8398,13.8424,13.8451,13.8477,13.8504,13.8531,13.8557,13.8584,13.861,13.8637,13.8663,13.869,13.8716,13.8743,13.877,13.8796,13.8823,13.8849,13.8876,13.8902,13.8929,13.8955,13.8982,13.9009,13.9035,13.9062,13.9088,13.9115,13.9141,13.9168,13.9194,13.9221,13.9248,13.9274,13.9301,13.9327,13.9354,13.938,13.9407,13.9433,13.946,13.9486,13.9513,13.9539,13.9566,13.9593,13.9619,13.9646,13.9672,13.9699,13.9725,13.9752,13.9778,13.9805,13.9831,13.9858,13.9884,13.9911,13.9937,13.9964,13.9991,14.0017,14.0044,14.007,14.0097,14.0123,14.015,14.0176,14.0203,14.0229,14.0256,14.0282,14.0309,14.0335,14.0362,14.0388,14.0415,14.0441,14.0468,14.0495,14.0521,14.0548,14.0574,14.0601,14.0627,14.0654,14.068,14.0707,14.0733,14.076,14.0786,14.0813,14.0839,14.0866,14.0892,14.0919,14.0945,14.0972,14.0998,14.1025,14.1051,14.1078,14.1104,14.1131,14.1157,14.1184,14.121,14.1237,14.1263,14.129,14.1316,14.1343,14.1369,14.1396,14.1422,14.1449,14.1475,14.1502,14.1528,14.1555,14.1581,14.1608,14.1634,14.1661,14.1687,14.1714,14.174,14.1767,14.1793,14.182,14.1846,14.1873,14.1899,14.1926,14.1952,14.1979,14.2005,14.2032,14.2058,14.2085,14.2111,14.2138,14.2164,14.2191,14.2217,14.2244,14.227,14.2297,14.2323,14.235,14.2376,14.2403,14.2429,14.2456,14.2482,14.2509,14.2535,14.2562,14.2588,14.2615,14.2641,14.2668,14.2694,14.2721,14.2747,14.2774,14.28,14.2827,14.2853,14.2879,14.2906,14.2932,14.2959,14.2985,14.3012,14.3038,14.3065,14.3091,14.3118,14.3144,14.3171,14.3197,14.3224,14.325,14.3277,14.3303,14.333,14.3356,14.3383,14.3409,14.3436,14.3462,14.3489,14.3515,14.3541,14.3568,14.3594,14.3621,14.3647,14.3674,14.37,14.3727,14.3753,14.378,14.3806,14.3833,14.3859,14.3886,14.3912,14.3939,14.3965,14.3992,14.4018,14.4045,14.4071,14.4097,14.4124,14.415,14.4177,14.4203,14.423,14.4256,14.4283,14.4309,14.4336,14.4362,14.4389,14.4415,14.4442,14.4468,14.4495,14.4521,14.4547,14.4574,14.46,14.4627,14.4653,14.468,14.4706,14.4733,14.4759,14.4786,14.4812,14.4839,14.4865,14.4892,14.4918,14.4945,14.4971,14.4997,14.5024,14.505,14.5077,14.5103,14.513,14.5156,14.5183,14.5209,14.5236,14.5262,14.5289,14.5315,14.5342,14.5368,14.5394,14.5421,14.5447,14.5474,14.55,14.5527,14.5553,14.558,14.5606,14.5633,14.5659,14.5686,14.5712,14.5739,14.5765,14.5791,14.5818,14.5844,14.5871,14.5897,14.5924,14.595,14.5977,14.6003,14.603,14.6056,14.6083,14.6109,14.6136,14.6162,14.6188,14.6215,14.6241,14.6268,14.6294,14.6321,14.6347,14.6374,14.64,14.6427,14.6453,14.648,14.6506,14.6532,14.6559,14.6585,14.6612,14.6638,14.6665,14.6691,14.6718,14.6744,14.6771,14.6797,14.6824,14.685,14.6877,14.6903,14.6929,14.6956,14.6982,14.7009,14.7035,14.7062,14.7088,14.7115,14.7141,14.7168,14.7194,14.7221,14.7247,14.7273,14.73,14.7326,14.7353,14.7379,14.7406,14.7432,14.7459,14.7485,14.7512,14.7538,14.7565,14.7591,14.7618,14.7644,14.767,14.7697,14.7723,14.775,14.7776,14.7803,14.7829,14.7856,14.7882,14.7909,14.7935,14.7962,14.7988,14.8014,14.8041,14.8067,14.8094,14.812,14.8147,14.8173,14.82,14.8226,14.8253,14.8279,14.8306,14.8332,14.8359,14.8385,14.8411,14.8438,14.8464,14.8491,14.8517,14.8544,14.857,14.8597,14.8623,14.865,14.8676,14.8703,14.8729,14.8756,14.8782,14.8809,14.8835,14.8861,14.8888,14.8914,14.8941,14.8967,14.8994,14.902,14.9047,14.9073,14.91,14.9126,14.9153,14.9179,14.9206,14.9232,14.9259,14.9285,14.9311,14.9338,14.9364,14.9391,14.9417,14.9444,14.947,14.9497,14.9523,14.955,14.9576,14.9603,14.9629,14.9656,14.9682,14.9709,14.9735,14.9762,14.9788,14.9815,14.9841,14.9867,14.9894,14.992,14.9947,14.9973,15,15.0026,15.0053,15.0079,15.0106,15.0132,15.0159,15.0185,15.0212,15.0238,15.0265,15.0291,15.0318,15.0344,15.0371,15.0397,15.0423,15.045,15.0476,15.0503,15.0529,15.0556,15.0582,15.0609,15.0635,15.0662,15.0688,15.0715,15.0741,15.0768,15.0794,15.0821,15.0847,15.0874,15.09,15.0927,15.0953,15.098,15.1006,15.1033,15.1059,15.1086,15.1112,15.1139,15.1165,15.1192,15.1218,15.1244,15.1271,15.1297,15.1324,15.135,15.1377,15.1404,15.143,15.1456,15.1483,15.1509,15.1536,15.1562,15.1589,15.1615,15.1642,15.1668,15.1695,15.1721,15.1748,15.1774,15.1801,15.1827,15.1854,15.188,15.1907,15.1933,15.196,15.1986,15.2013,15.2039,15.2066,15.2092,15.2119,15.2145,15.2172,15.2198,15.2225,15.2251,15.2278,15.2304,15.2331,15.2357,15.2384,15.241,15.2437,15.2463,15.2489,15.2516,15.2543,15.257,15.2596,15.2622,15.2649,15.2675,15.2702,15.2728,15.2755,15.2781,15.2808,15.2834,15.2861,15.2887,15.2914,15.294,15.2967,15.2993,15.302,15.3046,15.3073,15.3099,15.3126,15.3152,15.3179,15.3205,15.3232,15.3258,15.3285,15.3311,15.3338,15.3364,15.3391,15.3417,15.3444,15.347,15.3497,15.3523,15.355,15.3577,15.3603,15.363,15.3656,15.3683,15.3709,15.3736,15.3762,15.3789,15.3815,15.3842,15.3868,15.3895,15.3921,15.3948,15.3974,15.4001,15.4027,15.4054,15.408,15.4107,15.4133,15.416,15.4186,15.4213,15.4239,15.4266,15.4293,15.4319,15.4346,15.4372,15.4399,15.4425,15.4452,15.4478,15.4505,15.4531,15.4558,15.4584,15.4611,15.4637,15.4664,15.469,15.4717,15.4743,15.477,15.4797,15.4823,15.485,15.4876,15.4903,15.4929,15.4956,15.4982,15.5009,15.5035,15.5062,15.5088,15.5115,15.5141,15.5168,15.5195,15.5221,15.5248,15.5274,15.5301,15.5327,15.5354,15.538,15.5407,15.5433,15.546,15.5486,15.5513,15.554,15.5566,15.5593,15.5619,15.5646,15.5672,15.5699,15.5725,15.5752,15.5778,15.5805,15.5832,15.5858,15.5885,15.5911,15.5938,15.5964,15.5991,15.6017,15.6044,15.607,15.6097,15.6124,15.615,15.6177,15.6203,15.623,15.6256,15.6283,15.6309,15.6336,15.6363,15.6389,15.6416,15.6442,15.6469,15.6495,15.6522,15.6548,15.6575,15.6602,15.6628,15.6655,15.6681,15.6708,15.6734,15.6761,15.6788,15.6814,15.6841,15.6867,15.6894,15.692,15.6947,15.6973,15.7,15.7027,15.7053,15.708,15.7106,15.7133,15.7159,15.7186,15.7213,15.7239,15.7266,15.7292,15.7319,15.7345,15.7372,15.7399,15.7425,15.7452,15.7478,15.7505,15.7531,15.7558,15.7585,15.7611,15.7638,15.7664,15.7691,15.7717,15.7744,15.7771,15.7797,15.7824,15.785,15.7877,15.7904,15.793,15.7957,15.7983,15.801,15.8036,15.8063,15.809,15.8116,15.8143,15.8169,15.8196,15.8223,15.8249,15.8276,15.8302,15.8329,15.8355,15.8382,15.8409,15.8435,15.8462,15.8488,15.8515,15.8542,15.8568,15.8595,15.8621,15.8648,15.8675,15.8701,15.8728,15.8754,15.8781,15.8808,15.8834,15.8861,15.8887,15.8914,15.8941,15.8967,15.8994,15.902,15.9047,15.9074,15.91,15.9127,15.9153,15.918,15.9207,15.9233,15.926,15.9286,15.9313,15.934,15.9366,15.9393,15.9419,15.9446,15.9473,15.9499,15.9526,15.9552,15.9579,15.9606,15.9632,15.9659,15.9686,15.9712,15.9739,15.9765,15.9792,15.9819,15.9845,15.9872,15.9898,15.9925,15.9952,15.9978,16.0005,16.0032,16.0058,16.0085,16.0111,16.0138,16.0165,16.0191,16.0218,16.0245,16.0271,16.0298,16.0324,16.0351,16.0378,16.0404,16.0431,16.0458,16.0484,16.0511,16.0537,16.0564,16.0591,16.0617,16.0644,16.0671,16.0697,16.0724,16.0751,16.0777,16.0804,16.083,16.0857,16.0884,16.091,16.0937,16.0964,16.099,16.1017,16.1044,16.107,16.1097,16.1123,16.115,16.1177,16.1203,16.123,16.1257,16.1283,16.131,16.1337,16.1363,16.139,16.1417,16.1443,16.147,16.1496,16.1523,16.155,16.1576,16.1603,16.163,16.1656,16.1683,16.171,16.1736,16.1763,16.179,16.1816,16.1843,16.187,16.1896,16.1923,16.195,16.1976,16.2003,16.203,16.2056,16.2083,16.211,16.2136,16.2163,16.219,16.2216,16.2243,16.227,16.2296,16.2323,16.235,16.2376,16.2403,16.243,16.2456,16.2483,16.251,16.2536,16.2563,16.259,16.2616,16.2643,16.267,16.2696,16.2723,16.275,16.2776,16.2803,16.283,16.2856,16.2883,16.291,16.2936,16.2963,16.299,16.3016,16.3043,16.307,16.3096,16.3123,16.315,16.3176,16.3203,16.323,16.3256,16.3283,16.331,16.3337,16.3363,16.339,16.3417,16.3443,16.347,16.3497,16.3523,16.355,16.3577,16.3603,16.363,16.3657,16.3684,16.371,16.3737,16.3764,16.379,16.3817,16.3844,16.387,16.3897,16.3924,16.395,16.3977,16.4004,16.4031,16.4057,16.4084,16.4111,16.4137,16.4164,16.4191,16.4217,16.4244,16.4271,16.4298,16.4324,16.4351,16.4378,16.4404,16.4431,16.4458,16.4485,16.4511,16.4538,16.4565,16.4591,16.4618,16.4645,16.4672,16.4698,16.4725,16.4752,16.4778,16.4805,16.4832,16.4859,16.4885,16.4912,16.4939,16.4965,16.4992,16.5019,16.5046,16.5072,16.5099,16.5126,16.5153,16.5179,16.5206,16.5233,16.5259,16.5286,16.5313,16.534,16.5366,16.5393,16.542,16.5446,16.5473,16.55,16.5526,16.5553,16.558,16.5607,16.5633,16.566,16.5687,16.5713,16.574,16.5767,16.5794,16.5821,16.5848,16.5874,16.5901,16.5928,16.5955,16.5981,16.6008,16.6035,16.6061,16.6088,16.6115,16.6141,16.6169,16.6195,16.6222,16.6249,16.6276,16.6302,16.6329,16.6356,16.6382,16.6409,16.6436,16.6463,16.6489,16.6516,16.6543,16.657,16.6597,16.6623,16.665,16.6677,16.6704,16.673,16.6757,16.6784,16.6811,16.6837,16.6864,16.6891,16.6918,16.6944,16.6971,16.6998,16.7025,16.7051,16.7078,16.7105,16.7132,16.7158,16.7185,16.7212,16.7239,16.7266,16.7292,16.7319,16.7346,16.7373,16.7399,16.7426,16.7453,16.748,16.7506,16.7533,16.756,16.7587,16.7614,16.764,16.7667,16.7694,16.7721,16.7747,16.7774,16.7801,16.7828,16.7855,16.7881,16.7908,16.7935,16.7962,16.7989,16.8015,16.8042,16.8069,16.8096,16.8122,16.8149,16.8176,16.8203,16.823,16.8256,16.8283,16.831,16.8337,16.8364,16.839,16.8417,16.8444,16.8471,16.8498,16.8524,16.8551,16.8578,16.8605,16.8631,16.8658,16.8685,16.8712,16.8739,16.8765,16.8792,16.8819,16.8846,16.8873,16.89,16.8926,16.8953,16.898,16.9007,16.9034,16.906,16.9087,16.9114,16.9141,16.9168,16.9194,16.9221,16.9248,16.9275,16.9302,16.9329,16.9355,16.9382,16.9409,16.9436,16.9463,16.9489,16.9516,16.9543,16.957,16.9597,16.9624,16.965,16.9677,16.9704,16.9731,16.9758,16.9784,16.9811,16.9838,16.9865,16.9892,16.9919,16.9945,16.9972,16.9999,17.0026,17.0053,17.008,17.0106,17.0133,17.016,17.0187,17.0214,17.0241,17.0267,17.0294,17.0321,17.0348,17.0375,17.0402,17.0428,17.0455,17.0482,17.0509,17.0536,17.0563,17.0589,17.0616,17.0643,17.067,17.0697,17.0724,17.0751,17.0777,17.0804,17.0831,17.0858,17.0885,17.0912,17.0938,17.0965,17.0992,17.1019,17.1046,17.1073,17.11,17.1126,17.1153,17.118,17.1207,17.1234,17.1261,17.1288,17.1314,17.1341,17.1368,17.1395,17.1422,17.1449,17.1476,17.1502,17.1529,17.1556,17.1583,17.161,17.1637,17.1664,17.169,17.1717,17.1744,17.1771,17.1798,17.1825,17.1852,17.1879,17.1905,17.1932,17.1959,17.1986,17.2013,17.204,17.2067,17.2094,17.212,17.2147,17.2174,17.2201,17.2228,17.2255,17.2282,17.2309,17.2335,17.2362,17.2389,17.2416,17.2443,17.247,17.2497,17.2524,17.255,17.2577,17.2604,17.2631,17.2658,17.2685,17.2712,17.2739,17.2766,17.2792,17.2819,17.2846,17.2873,17.29,17.2927,17.2954,17.2981,17.3008,17.3035,17.3061,17.3088,17.3115,17.3142,17.3169,17.3196,17.3223,17.325,17.3277,17.3303,17.333,17.3357,17.3384,17.3411,17.3438,17.3465,17.3492,17.3519,17.3546,17.3573,17.3599,17.3626,17.3653,17.368,17.3707,17.3734,17.3761,17.3788]],"sim_provavel":[[10.5356,10.5397,10.5438,10.5478,10.5519,10.556,10.56,10.5641,10.5682,10.5722,10.5763,10.5804,10.5844,10.5885,10.5925,10.5966,10.6007,10.6047,10.6088,10.6129,10.6169,10.621,10.625,10.6291,10.6332,10.6372,10.6413,10.6453,10.6494,10.6535,10.6575,10.6616,10.6656,10.6697,10.6738,10.6778,10.6819,10.6859,10.69,10.694,10.6981,10.7022,10.7062,10.7103,10.7143,10.7184,10.7224,10.7265,10.7306,10.7346,10.7387,10.7427,10.7468,10.7508,10.7549,10.7589,10.763,10.767,10.7711,10.7751,10.7792,10.7833,10.7873,10.7914,10.7954,10.7995,10.8035,10.8076,10.8116,10.8157,10.8197,10.8238,10.8278,10.8319,10.8359,10.8399,10.844,10.848,10.8521,10.8561,10.8602,10.8642,10.8683,10.8723,10.8764,10.8804,10.8845,10.8885,10.8926,10.8966,10.9006,10.9047,10.9087,10.9128,10.9168,10.9209,10.9249,10.9289,10.933,10.937,10.9411,10.9451,10.9491,10.9532,10.9572,10.9613,10.9653,10.9693,10.9734,10.9774,10.9815,10.9855,10.9895,10.9936,10.9976,11.0017,11.0057,11.0097,11.0138,11.0178,11.0218,11.0259,11.0299,11.0339,11.038,11.042,11.046,11.0501,11.0541,11.0581,11.0622,11.0662,11.0702,11.0743,11.0783,11.0823,11.0864,11.0904,11.0944,11.0984,11.1025,11.1065,11.1105,11.1146,11.1186,11.1226,11.1266,11.1307,11.1347,11.1387,11.1428,11.1468,11.1508,11.1548,11.1589,11.1629,11.1669,11.1709,11.175,11.179,11.183,11.187,11.191,11.1951,11.1991,11.2031,11.2071,11.2112,11.2152,11.2192,11.2232,11.2272,11.2313,11.2353,11.2393,11.2433,11.2473,11.2513,11.2554,11.2594,11.2634,11.2674,11.2714,11.2754,11.2795,11.2835,11.2875,11.2915,11.2955,11.2995,11.3035,11.3076,11.3116,11.3156,11.3196,11.3236,11.3276,11.3316,11.3356,11.3396,11.3437,11.3477,11.3517,11.3557,11.3597,11.3637,11.3677,11.3717,11.3757,11.3797,11.3837,11.3877,11.3917,11.3958,11.3998,11.4038,11.4078,11.4118,11.4158,11.4198,11.4238,11.4278,11.4318,11.4358,11.4398,11.4438,11.4478,11.4518,11.4558,11.4598,11.4638,11.4678,11.4718,11.4758,11.4798,11.4838,11.4878,11.4918,11.4958,11.4998,11.5038,11.5078,11.5117,11.5157,11.5197,11.5237,11.5277,11.5317,11.5357,11.5397,11.5437,11.5477,11.5517,11.5557,11.5597,11.5637,11.5676,11.5716,11.5756,11.5796,11.5836,11.5876,11.5916,11.5956,11.5995,11.6035,11.6075,11.6115,11.6155,11.6195,11.6235,11.6274,11.6314,11.6354,11.6394,11.6434,11.6474,11.6513,11.6553,11.6593,11.6633,11.6673,11.6712,11.6752,11.6792,11.6832,11.6872,11.6911,11.6951,11.6991,11.7031,11.7071,11.711,11.715,11.719,11.723,11.7269,11.7309,11.7349,11.7389,11.7428,11.7468,11.7508,11.7547,11.7587,11.7627,11.7667,11.7706,11.7746,11.7786,11.7825,11.7865,11.7905,11.7944,11.7984,11.8024,11.8063,11.8103,11.8143,11.8182,11.8222,11.8262,11.8301,11.8341,11.8381,11.842,11.846,11.85,11.8539,11.8579,11.8618,11.8658,11.8698,11.8737,11.8777,11.8816,11.8856,11.8896,11.8935,11.8975,11.9014,11.9054,11.9094,11.9133,11.9173,11.9212,11.9252,11.9291,11.9331,11.937,11.941,11.945,11.9489,11.9529,11.9568,11.9608,11.9647,11.9687,11.9726,11.9766,11.9805,11.9845,11.9884,11.9924,11.9963,12.0003,12.0042,12.0082,12.0121,12.016,12.02,12.0239,12.0279,12.0318,12.0358,12.0397,12.0437,12.0476,12.0515,12.0555,12.0594,12.0634,12.0673,12.0713,12.0752,12.0791,12.0831,12.087,12.091,12.0949,12.0988,12.1028,12.1067,12.1106,12.1146,12.1185,12.1224,12.1264,12.1303,12.1343,12.1382,12.1421,12.1461,12.15,12.1539,12.1578,12.1618,12.1657,12.1696,12.1736,12.1775,12.1814,12.1854,12.1893,12.1932,12.1971,12.2011,12.205,12.2089,12.2129,12.2168,12.2207,12.2246,12.2286,12.2325,12.2364,12.2403,12.2443,12.2482,12.2521,12.256,12.2599,12.2639,12.2678,12.2717,12.2756,12.2795,12.2835,12.2874,12.2913,12.2952,12.2991,12.303,12.307,12.3109,12.3148,12.3187,12.3226,12.3265,12.3305,12.3344,12.3383,12.3422,12.3461,12.35,12.3539,12.3578,12.3618,12.3657,12.3696,12.3735,12.3774,12.3813,12.3852,12.3891,12.393,12.3969,12.4008,12.4048,12.4087,12.4126,12.4165,12.4204,12.4243,12.4282,12.4321,12.436,12.4399,12.4438,12.4477,12.4516,12.4555,12.4594,12.4633,12.4672,12.4711,12.475,12.4789,12.4828,12.4867,12.4906,12.4945,12.4984,12.5023,12.5062,12.5101,12.514,12.5179,12.5218,12.5257,12.5296,12.5334,12.5373,12.5412,12.5451,12.549,12.5529,12.5568,12.5607,12.5646,12.5685,12.5724,12.5762,12.5801,12.584,12.5879,12.5918,12.5957,12.5996,12.6035,12.6073,12.6112,12.6151,12.619,12.6229,12.6268,12.6307,12.6345,12.6384,12.6423,12.6462,12.6501,12.6539,12.6578,12.6617,12.6656,12.6695,12.6733,12.6772,12.6811,12.685,12.6889,12.6927,12.6966,12.7005,12.7044,12.7082,12.7121,12.716,12.7199,12.7237,12.7276,12.7315,12.7354,12.7392,12.7431,12.747,12.7508,12.7547,12.7586,12.7625,12.7663,12.7702,12.7741,12.7779,12.7818,12.7857,12.7895,12.7934,12.7973,12.8011,12.805,12.8089,12.8127,12.8166,12.8205,12.8243,12.8282,12.8321,12.8359,12.8398,12.8436,12.8475,12.8514,12.8552,12.8591,12.8629,12.8668,12.8707,12.8745,12.8784,12.8822,12.8861,12.89,12.8938,12.8977,12.9015,12.9054,12.9092,12.9131,12.9169,12.9208,12.9247,12.9285,12.9324,12.9362,12.9401,12.9439,12.9478,12.9516,12.9555,12.9593,12.9632,12.967,12.9709,12.9747,12.9786,12.9824,12.9863,12.9901,12.994,12.9978,13.0017,13.0055,13.0093,13.0132,13.017,13.0209,13.0247,13.0286,13.0324,13.0363,13.0401,13.0439,13.0478,13.0516,13.0555,13.0593,13.0631,13.067,13.0708,13.0747,13.0785,13.0823,13.0862,13.09,13.0939,13.0977,13.1015,13.1054,13.1092,13.113,13.1169,13.1207,13.1245,13.1284,13.1322,13.136,13.1399,13.1437,13.1475,13.1514,13.1552,13.159,13.1629,13.1667,13.1705,13.1744,13.1782,13.182,13.1858,13.1897,13.1935,13.1973,13.2012,13.205,13.2088,13.2126,13.2165,13.2203,13.2241,13.2279,13.2318,13.2356,13.2394,13.2432,13.2471,13.2509,13.2547,13.2585,13.2623,13.2662,13.27,13.2738,13.2776,13.2814,13.2853,13.2891,13.2929,13.2967,13.3005,13.3044,13.3082,13.312,13.3158,13.3196,13.3234,13.3273,13.3311,13.3349,13.3387,13.3425,13.3463,13.3501,13.354,13.3578,13.3616,13.3654,13.3692,13.373,13.3768,13.3806,13.3845,13.3883,13.3921,13.3959,13.3997,13.4035,13.4073,13.4111,13.4149,13.4187,13.4225,13.4263,13.4302,13.434,13.4378,13.4416,13.4454,13.4492,13.453,13.4568,13.4606,13.4644,13.4682,13.472,13.4758,13.4796,13.4834,13.4872,13.491,13.4948,13.4986,13.5024,13.5062,13.51,13.5138,13.5176,13.5214,13.5252,13.529,13.5328,13.5366,13.5404,13.5442,13.548,13.5518,13.5556,13.5594,13.5632,13.567,13.5708,13.5746,13.5784,13.5821,13.5859,13.5897,13.5935,13.5973,13.6011,13.6049,13.6087,13.6125,13.6163,13.6201,13.6239,13.6276,13.6314,13.6352,13.639,13.6428,13.6466,13.6504,13.6542,13.6579,13.6617,13.6655,13.6693,13.6731,13.6769,13.6807,13.6844,13.6882,13.692,13.6958,13.6996,13.7034,13.7071,13.7109,13.7147,13.7185,13.7223,13.7261,13.7298,13.7336,13.7374,13.7412,13.745,13.7487,13.7525,13.7563,13.7601,13.7639,13.7676,13.7714,13.7752,13.779,13.7827,13.7865,13.7903,13.7941,13.7979,13.8016,13.8054,13.8092,13.813,13.8167,13.8205,13.8243,13.828,13.8318,13.8356,13.8394,13.8431,13.8469,13.8507,13.8545,13.8582,13.862,13.8658,13.8695,13.8733,13.8771,13.8808,13.8846,13.8884,13.8921,13.8959,13.8997,13.9035,13.9072,13.911,13.9148,13.9185,13.9223,13.9261,13.9298,13.9336,13.9373,13.9411,13.9449,13.9486,13.9524,13.9562,13.9599,13.9637,13.9675,13.9712,13.975,13.9787,13.9825,13.9863,13.99,13.9938,13.9976,14.0013,14.0051,14.0088,14.0126,14.0164,14.0201,14.0239,14.0276,14.0314,14.0351,14.0389,14.0427,14.0464,14.0502,14.0539,14.0577,14.0614,14.0652,14.069,14.0727,14.0765,14.0802,14.084,14.0877,14.0915,14.0952,14.099,14.1027,14.1065,14.1102,14.114,14.1177,14.1215,14.1253,14.129,14.1328,14.1365,14.1403,14.144,14.1478,14.1515,14.1553,14.159,14.1628,14.1665,14.1702,14.174,14.1777,14.1815,14.1852,14.189,14.1927,14.1965,14.2002,14.204,14.2077,14.2115,14.2152,14.219,14.2227,14.2264,14.2302,14.2339,14.2377,14.2414,14.2452,14.2489,14.2526,14.2564,14.2601,14.2639,14.2676,14.2714,14.2751,14.2788,14.2826,14.2863,14.2901,14.2938,14.2975,14.3013,14.305,14.3088,14.3125,14.3162,14.32,14.3237,14.3275,14.3312,14.3349,14.3387,14.3424,14.3461,14.3499,14.3536,14.3574,14.3611,14.3648,14.3686,14.3723,14.376,14.3798,14.3835,14.3872,14.391,14.3947,14.3984,14.4022,14.4059,14.4096,14.4134,14.4171,14.4208,14.4246,14.4283,14.432,14.4358,14.4395,14.4432,14.4469,14.4507,14.4544,14.4581,14.4619,14.4656,14.4693,14.4731,14.4768,14.4805,14.4842,14.488,14.4917,14.4954,14.4992,14.5029,14.5066,14.5103,14.5141,14.5178,14.5215,14.5252,14.529,14.5327,14.5364,14.5401,14.5439,14.5476,14.5513,14.555,14.5588,14.5625,14.5662,14.5699,14.5737,14.5774,14.5811,14.5848,14.5886,14.5923,14.596,14.5997,14.6034,14.6072,14.6109,14.6146,14.6183,14.622,14.6258,14.6295,14.6332,14.6369,14.6406,14.6444,14.6481,14.6518,14.6555,14.6592,14.663,14.6667,14.6704,14.6741,14.6778,14.6815,14.6853,14.689,14.6927,14.6964,14.7001,14.7038,14.7076,14.7113,14.715,14.7187,14.7224,14.7261,14.7298,14.7336,14.7373,14.741,14.7447,14.7484,14.7521,14.7558,14.7596,14.7633,14.767,14.7707,14.7744,14.7781,14.7818,14.7855,14.7893,14.793,14.7967,14.8004,14.8041,14.8078,14.8115,14.8152,14.8189,14.8227,14.8264,14.8301,14.8338,14.8375,14.8412,14.8449,14.8486,14.8523,14.856,14.8597,14.8634,14.8672,14.8709,14.8746,14.8783,14.882,14.8857,14.8894,14.8931,14.8968,14.9005,14.9042,14.9079,14.9116,14.9153,14.919,14.9228,14.9265,14.9302,14.9339,14.9376,14.9413,14.945,14.9487,14.9524,14.9561,14.9598,14.9635,14.9672,14.9709,14.9746,14.9783,14.982,14.9857,14.9894,14.9931,14.9968,15.0005,15.0042,15.0079,15.0116,15.0153,15.019,15.0227,15.0264,15.0301,15.0338,15.0375,15.0412,15.0449,15.0486,15.0523,15.056,15.0597,15.0634,15.0671,15.0708,15.0745,15.0782,15.0819,15.0856,15.0893,15.093,15.0967,15.1004,15.1041,15.1078,15.1115,15.1152,15.1189,15.1226,15.1263,15.13,15.1337,15.1374,15.141,15.1447,15.1484,15.1521,15.1558,15.1595,15.1632,15.1669,15.1706,15.1743,15.178,15.1817,15.1854,15.1891,15.1928,15.1965,15.2002,15.2038,15.2075,15.2112,15.2149,15.2186,15.2223,15.226,15.2297,15.2334,15.2371,15.2408,15.2445,15.2481,15.2518,15.2555,15.2592,15.2629,15.2666,15.2703,15.274,15.2777,15.2814,15.285,15.2887,15.2924,15.2961,15.2998,15.3035,15.3072,15.3109,15.3146,15.3182,15.3219,15.3256,15.3293,15.333,15.3367,15.3404,15.3441,15.3477,15.3514,15.3551,15.3588,15.3625,15.3662,15.3699,15.3735,15.3772,15.3809,15.3846,15.3883,15.392,15.3957,15.3993,15.403,15.4067,15.4104,15.4141,15.4178,15.4214,15.4251,15.4288,15.4325,15.4362,15.4399,15.4435,15.4472,15.4509,15.4546,15.4583,15.462,15.4656,15.4693,15.473,15.4767,15.4804,15.4841,15.4877,15.4914,15.4951,15.4988,15.5025,15.5062,15.5098,15.5135,15.5172,15.5209,15.5246,15.5282,15.5319,15.5356,15.5393,15.543,15.5466,15.5503,15.554,15.5577,15.5614,15.565,15.5687,15.5724,15.5761,15.5798,15.5834,15.5871,15.5908,15.5945,15.5982,15.6018,15.6055,15.6092,15.6129,15.6165,15.6202,15.6239,15.6276,15.6313,15.6349,15.6386,15.6423,15.646,15.6496,15.6533,15.657,15.6607,15.6643,15.668,15.6717,15.6754,15.679,15.6827,15.6864,15.6901,15.6937,15.6974,15.7011,15.7048,15.7084,15.7121,15.7158,15.7195,15.7231,15.7268,15.7305,15.7342,15.7378,15.7415,15.7452,15.7489,15.7525,15.7562,15.7599,15.7636,15.7672,15.7709,15.7746,15.7783,15.7819,15.7856,15.7893,15.7929,15.7966,15.8003,15.804,15.8076,15.8113,15.815,15.8186,15.8223,15.826,15.8297,15.8333,15.837,15.8407,15.8443,15.848,15.8517,15.8554,15.859,15.8627,15.8664,15.87,15.8737,15.8774,15.8811,15.8847,15.8884,15.8921,15.8957,15.8994,15.9031,15.9067,15.9104,15.9141,15.9178,15.9214,15.9251,15.9288,15.9324,15.9361,15.9398,15.9434,15.9471,15.9508,15.9544,15.9581,15.9618,15.9654,15.9691,15.9728,15.9764,15.9801,15.9838,15.9875,15.9911,15.9948,15.9985,16.0021,16.0058,16.0095,16.0131,16.0168,16.0204,16.0241,16.0278,16.0314,16.0351,16.0388,16.0424,16.0461,16.0498,16.0534,16.0571,16.0608,16.0644,16.0681,16.0718,16.0754,16.0791,16.0828,16.0864,16.0901,16.0938,16.0974,16.1011,16.1048,16.1084,16.1121,16.1158,16.1194,16.1231,16.1267,16.1304,16.1341,16.1377,16.1414,16.1451,16.1487,16.1524,16.1561,16.1597,16.1634,16.167,16.1707,16.1744,16.178,16.1817,16.1854,16.189,16.1927,16.1964,16.2,16.2037,16.2074,16.211,16.2147,16.2183,16.222,16.2256,16.2293,16.233,16.2366,16.2403,16.244,16.2476,16.2513,16.2549,16.2586,16.2623,16.2659,16.2696,16.2732,16.2769,16.2806,16.2843,16.2879,16.2916,16.2952,16.2989,16.3025,16.3062,16.3099,16.3135,16.3172,16.3208,16.3245,16.3282,16.3318,16.3355,16.3391,16.3428,16.3465,16.3501,16.3538,16.3574,16.3611,16.3648,16.3684,16.3721,16.3757,16.3794,16.383,16.3867,16.3904,16.394,16.3977,16.4013,16.405,16.4087,16.4123,16.416,16.4196,16.4233,16.427,16.4306,16.4343,16.4379,16.4416,16.4452,16.4489,16.4526,16.4562,16.4599,16.4635,16.4672,16.4709,16.4745,16.4782,16.4818,16.4855,16.4891,16.4928,16.4964,16.5001,16.5038,16.5074,16.5111,16.5147,16.5184,16.522,16.5257,16.5293,16.533,16.5367,16.5403,16.544,16.5476,16.5513,16.555,16.5586,16.5623,16.5659,16.5696,16.5732,16.5769,16.5805,16.5842,16.5879,16.5915,16.5952,16.5988,16.6025,16.6061,16.6098,16.6134,16.6171,16.6208,16.6244,16.6281,16.6317,16.6354,16.639,16.6427,16.6463,16.65,16.6536,16.6573,16.661,16.6646,16.6683,16.6719,16.6756,16.6792,16.6829,16.6865,16.6902,16.6938,16.6975,16.7012,16.7048,16.7085,16.7121,16.7158,16.7194,16.7231,16.7267,16.7304,16.734,16.7377,16.7413,16.745,16.7487,16.7523,16.756,16.7596,16.7633,16.7669,16.7706,16.7742,16.7779,16.7815,16.7852,16.7888,16.7925,16.7961,16.7998,16.8034,16.8071,16.8108,16.8144,16.8181,16.8217,16.8254,16.829,16.8327,16.8363,16.84,16.8436,16.8473,16.8509,16.8546,16.8582,16.8619,16.8655,16.8692,16.8728,16.8765,16.8801,16.8838,16.8874,16.8911,16.8947,16.8984,16.902,16.9057,16.9094,16.913,16.9167,16.9203,16.924,16.9276,16.9313,16.9349,16.9386,16.9422,16.9459,16.9495,16.9532,16.9568,16.9605,16.9641,16.9678,16.9714,16.9751,16.9787,16.9824,16.986,16.9897,16.9933,16.997,17.0006,17.0043,17.0079,17.0116,17.0152,17.0189,17.0225,17.0262,17.0298,17.0335,17.0371,17.0408,17.0444,17.0481,17.0517,17.0554,17.059,17.0627,17.0663,17.07,17.0736,17.0773,17.0809,17.0846,17.0882,17.0919,17.0955,17.0992,17.1028,17.1065,17.1101,17.1138,17.1174,17.1211,17.1247,17.1284,17.132,17.1357,17.1393,17.143,17.1466,17.1503,17.1539,17.1576,17.1612,17.1649,17.1685,17.1722,17.1758,17.1795,17.1831,17.1867,17.1904,17.194,17.1977,17.2013,17.205,17.2086,17.2123,17.2159,17.2196,17.2232,17.2269,17.2305,17.2342,17.2378,17.2415,17.2451,17.2488,17.2524,17.2561,17.2597,17.2634,17.267,17.2707,17.2743,17.278,17.2816,17.2853,17.2889,17.2925,17.2962,17.2998,17.3035,17.3071,17.3108,17.3144,17.3181,17.3217,17.3254,17.329,17.3327,17.3363,17.34,17.3436,17.3473,17.3509,17.3546,17.3582,17.3619,17.3655,17.3691,17.3728,17.3764,17.3801,17.3837,17.3874,17.391,17.3947,17.3983,17.402,17.4056,17.4093,17.4129,17.4166,17.4202,17.4239,17.4275,17.4311,17.4348,17.4384,17.4421,17.4457,17.4494,17.453,17.4567,17.4603,17.464,17.4676,17.4713,17.4749,17.4786,17.4822,17.4858,17.4895,17.4931,17.4968,17.5004,17.5041,17.5077,17.5114,17.515,17.5187,17.5223,17.526,17.5296,17.5332,17.5369,17.5405,17.5442,17.5478,17.5515,17.5551,17.5588,17.5624,17.5661,17.5697,17.5734,17.577,17.5807,17.5843,17.5879,17.5916,17.5952,17.5989,17.6025,17.6062,17.6098,17.6135,17.6171,17.6208,17.6244,17.628,17.6317,17.6353,17.639,17.6426,17.6463,17.6499,17.6536,17.6572,17.6609,17.6645,17.6682,17.6718,17.6754,17.6791,17.6827,17.6864,17.69,17.6937,17.6973,17.701,17.7046,17.7083,17.7119,17.7155,17.7192,17.7228,17.7265,17.7301,17.7338,17.7374,17.7411,17.7447,17.7484,17.752,17.7556,17.7593,17.7629,17.7666,17.7702,17.7739,17.7775,17.7812,17.7848,17.7885,17.7921,17.7957,17.7994,17.803,17.8067,17.8103,17.814,17.8176,17.8213,17.8249,17.8286,17.8322,17.8359,17.8395,17.8431,17.8468,17.8504,17.8541,17.8577,17.8614,17.865,17.8686,17.8723,17.8759,17.8796,17.8832,17.8869,17.8905,17.8941,17.8978,17.9014,17.9051,17.9087,17.9124,17.916,17.9197,17.9233,17.927,17.9306,17.9343,17.9379,17.9415,17.9452,17.9488,17.9525,17.9561,17.9598,17.9634,17.9671,17.9707,17.9743,17.978,17.9816,17.9853,17.9889,17.9926,17.9962,17.9999,18.0035,18.0071,18.0108,18.0144,18.0181,18.0217,18.0254,18.029,18.0327,18.0363,18.0399,18.0436,18.0472,18.0509,18.0545,18.0582,18.0618,18.0655,18.0691,18.0728,18.0764,18.08,18.0837,18.0873,18.091,18.0946,18.0983,18.1019,18.1056,18.1092,18.1128,18.1165,18.1201,18.1238,18.1274,18.1311,18.1347,18.1384,18.142,18.1456,18.1493,18.1529,18.1566,18.1602,18.1639,18.1675,18.1712,18.1748,18.1784,18.1821,18.1857,18.1894,18.193,18.1967,18.2003,18.204,18.2076,18.2112,18.2149,18.2185,18.2222,18.2258,18.2295,18.2331,18.2368,18.2404,18.244,18.2477,18.2513,18.255,18.2586,18.2623,18.2659,18.2696,18.2732,18.2768,18.2805,18.2841,18.2878,18.2914,18.2951,18.2987,18.3024,18.306,18.3096,18.3133,18.3169,18.3206,18.3242,18.3279,18.3315,18.3352,18.3388,18.3424,18.3461,18.3497,18.3534,18.357,18.3607,18.3643,18.368,18.3716,18.3752,18.3789,18.3825,18.3862,18.3898,18.3935,18.3971,18.4008,18.4044,18.408,18.4117,18.4153,18.419,18.4226,18.4263,18.4299,18.4336,18.4372,18.4408,18.4445,18.4481,18.4518,18.4554,18.4591,18.4627,18.4664,18.47,18.4736,18.4773,18.4809,18.4846,18.4882,18.4919,18.4955,18.4992,18.5028,18.5064,18.5101,18.5137,18.5174,18.521,18.5247,18.5283,18.532,18.5356,18.5392,18.5429,18.5465,18.5502,18.5538,18.5575,18.5611,18.5648,18.5684,18.572,18.5757,18.5793,18.583,18.5866,18.5903,18.5939,18.5976,18.6012,18.6048,18.6085,18.6121,18.6158,18.6194,18.6231,18.6267,18.6304,18.634,18.6376,18.6413,18.6449,18.6486,18.6522,18.6559,18.6595,18.6632,18.6668,18.6704,18.6741,18.6777,18.6814,18.685,18.6887,18.6923,18.696,18.6996,18.7033,18.7069,18.7105,18.7142,18.7178,18.7215,18.7251,18.7288,18.7324,18.7361,18.7397,18.7433,18.747,18.7506,18.7543,18.7579,18.7616,18.7652,18.7689,18.7725,18.7761,18.7798,18.7834,18.7871,18.7907,18.7944,18.798,18.8017,18.8053,18.809,18.8126,18.8162,18.8199,18.8235,18.8272,18.8308,18.8345,18.8381,18.8418,18.8454,18.849,18.8527,18.8563,18.86,18.8636,18.8673,18.8709,18.8746,18.8782,18.8819,18.8855,18.8891,18.8928,18.8964,18.9001,18.9037,18.9074,18.911,18.9147,18.9183,18.922,18.9256,18.9292,18.9329,18.9365,18.9402,18.9438,18.9475,18.9511,18.9548,18.9584,18.9621,18.9657,18.9693,18.973,18.9766,18.9803,18.9839,18.9876,18.9912,18.9949,18.9985,19.0021,19.0058,19.0094,19.0131,19.0167,19.0204,19.024,19.0277,19.0313,19.035,19.0386,19.0423,19.0459,19.0495,19.0532,19.0568,19.0605,19.0641,19.0678,19.0714,19.0751,19.0787,19.0824,19.086,19.0896,19.0933,19.0969,19.1006,19.1042,19.1079,19.1115,19.1152,19.1188,19.1225,19.1261,19.1297,19.1334,19.137,19.1407,19.1443,19.148,19.1516,19.1553,19.1589,19.1626,19.1662,19.1699,19.1735,19.1771,19.1808,19.1844,19.1881,19.1917,19.1954],[9.8709,9.875,9.879,9.8831,9.8872,9.8912,9.8953,9.8994,9.9034,9.9075,9.9115,9.9156,9.9197,9.9237,9.9278,9.9318,9.9359,9.94,9.944,9.9481,9.9521,9.9562,9.9602,9.9643,9.9684,9.9724,9.9765,9.9805,9.9846,9.9886,9.9927,9.9967,10.0008,10.0048,10.0089,10.0129,10.017,10.021,10.0251,10.0291,10.0332,10.0372,10.0413,10.0453,10.0494,10.0534,10.0575,10.0615,10.0655,10.0696,10.0736,10.0777,10.0817,10.0858,10.0898,10.0938,10.0979,10.1019,10.106,10.11,10.114,10.1181,10.1221,10.1261,10.1302,10.1342,10.1383,10.1423,10.1463,10.1504,10.1544,10.1584,10.1625,10.1665,10.1705,10.1745,10.1786,10.1826,10.1866,10.1907,10.1947,10.1987,10.2027,10.2068,10.2108,10.2148,10.2188,10.2229,10.2269,10.2309,10.2349,10.239,10.243,10.247,10.251,10.255,10.2591,10.2631,10.2671,10.2711,10.2751,10.2792,10.2832,10.2872,10.2912,10.2952,10.2992,10.3032,10.3073,10.3113,10.3153,10.3193,10.3233,10.3273,10.3313,10.3353,10.3394,10.3434,10.3474,10.3514,10.3554,10.3594,10.3634,10.3674,10.3714,10.3754,10.3794,10.3834,10.3874,10.3914,10.3954,10.3994,10.4034,10.4074,10.4114,10.4154,10.4194,10.4234,10.4274,10.4314,10.4354,10.4394,10.4434,10.4474,10.4514,10.4554,10.4594,10.4634,10.4674,10.4713,10.4753,10.4793,10.4833,10.4873,10.4913,10.4953,10.4993,10.5033,10.5072,10.5112,10.5152,10.5192,10.5232,10.5272,10.5312,10.5351,10.5391,10.5431,10.5471,10.5511,10.555,10.559,10.563,10.567,10.5709,10.5749,10.5789,10.5829,10.5869,10.5908,10.5948,10.5988,10.6027,10.6067,10.6107,10.6147,10.6186,10.6226,10.6266,10.6305,10.6345,10.6385,10.6424,10.6464,10.6504,10.6543,10.6583,10.6623,10.6662,10.6702,10.6742,10.6781,10.6821,10.686,10.69,10.694,10.6979,10.7019,10.7058,10.7098,10.7138,10.7177,10.7217,10.7256,10.7296,10.7335,10.7375,10.7414,10.7454,10.7493,10.7533,10.7572,10.7612,10.7651,10.7691,10.773,10.777,10.7809,10.7849,10.7888,10.7928,10.7967,10.8007,10.8046,10.8085,10.8125,10.8164,10.8204,10.8243,10.8282,10.8322,10.8361,10.8401,10.844,10.8479,10.8519,10.8558,10.8597,10.8637,10.8676,10.8715,10.8755,10.8794,10.8833,10.8873,10.8912,10.8951,10.8991,10.903,10.9069,10.9108,10.9148,10.9187,10.9226,10.9265,10.9305,10.9344,10.9383,10.9422,10.9462,10.9501,10.954,10.9579,10.9618,10.9658,10.9697,10.9736,10.9775,10.9814,10.9853,10.9893,10.9932,10.9971,11.001,11.0049,11.0088,11.0127,11.0166,11.0206,11.0245,11.0284,11.0323,11.0362,11.0401,11.044,11.0479,11.0518,11.0557,11.0596,11.0635,11.0674,11.0713,11.0752,11.0791,11.083,11.0869,11.0908,11.0947,11.0986,11.1025,11.1064,11.1103,11.1142,11.1181,11.122,11.1259,11.1298,11.1337,11.1376,11.1415,11.1454,11.1493,11.1531,11.157,11.1609,11.1648,11.1687,11.1726,11.1765,11.1804,11.1842,11.1881,11.192,11.1959,11.1998,11.2037,11.2075,11.2114,11.2153,11.2192,11.2231,11.2269,11.2308,11.2347,11.2386,11.2424,11.2463,11.2502,11.2541,11.2579,11.2618,11.2657,11.2695,11.2734,11.2773,11.2812,11.285,11.2889,11.2928,11.2966,11.3005,11.3044,11.3082,11.3121,11.316,11.3198,11.3237,11.3275,11.3314,11.3353,11.3391,11.343,11.3468,11.3507,11.3546,11.3584,11.3623,11.3661,11.37,11.3738,11.3777,11.3815,11.3854,11.3893,11.3931,11.397,11.4008,11.4047,11.4085,11.4124,11.4162,11.42,11.4239,11.4277,11.4316,11.4354,11.4393,11.4431,11.447,11.4508,11.4546,11.4585,11.4623,11.4662,11.47,11.4738,11.4777,11.4815,11.4854,11.4892,11.493,11.4969,11.5007,11.5045,11.5084,11.5122,11.516,11.5199,11.5237,11.5275,11.5314,11.5352,11.539,11.5428,11.5467,11.5505,11.5543,11.5581,11.562,11.5658,11.5696,11.5734,11.5773,11.5811,11.5849,11.5887,11.5925,11.5964,11.6002,11.604,11.6078,11.6116,11.6154,11.6193,11.6231,11.6269,11.6307,11.6345,11.6383,11.6421,11.6459,11.6498,11.6536,11.6574,11.6612,11.665,11.6688,11.6726,11.6764,11.6802,11.684,11.6878,11.6916,11.6954,11.6992,11.703,11.7068,11.7106,11.7144,11.7182,11.722,11.7258,11.7296,11.7334,11.7372,11.741,11.7448,11.7486,11.7524,11.7562,11.76,11.7638,11.7676,11.7714,11.7752,11.779,11.7827,11.7865,11.7903,11.7941,11.7979,11.8017,11.8055,11.8093,11.813,11.8168,11.8206,11.8244,11.8282,11.8319,11.8357,11.8395,11.8433,11.8471,11.8508,11.8546,11.8584,11.8622,11.866,11.8697,11.8735,11.8773,11.8811,11.8848,11.8886,11.8924,11.8961,11.8999,11.9037,11.9074,11.9112,11.915,11.9188,11.9225,11.9263,11.9301,11.9338,11.9376,11.9413,11.9451,11.9489,11.9526,11.9564,11.9602,11.9639,11.9677,11.9714,11.9752,11.979,11.9827,11.9865,11.9902,11.994,11.9977,12.0015,12.0052,12.009,12.0128,12.0165,12.0203,12.024,12.0278,12.0315,12.0353,12.039,12.0428,12.0465,12.0502,12.054,12.0577,12.0615,12.0652,12.069,12.0727,12.0765,12.0802,12.0839,12.0877,12.0914,12.0952,12.0989,12.1026,12.1064,12.1101,12.1139,12.1176,12.1213,12.1251,12.1288,12.1325,12.1363,12.14,12.1437,12.1475,12.1512,12.1549,12.1587,12.1624,12.1661,12.1698,12.1736,12.1773,12.181,12.1848,12.1885,12.1922,12.1959,12.1997,12.2034,12.2071,12.2108,12.2145,12.2183,12.222,12.2257,12.2294,12.2331,12.2369,12.2406,12.2443,12.248,12.2517,12.2554,12.2592,12.2629,12.2666,12.2703,12.274,12.2777,12.2814,12.2851,12.2889,12.2926,12.2963,12.3,12.3037,12.3074,12.3111,12.3148,12.3185,12.3222,12.3259,12.3296,12.3333,12.337,12.3407,12.3444,12.3481,12.3518,12.3555,12.3592,12.3629,12.3666,12.3703,12.374,12.3777,12.3814,12.3851,12.3888,12.3925,12.3962,12.3999,12.4036,12.4073,12.411,12.4147,12.4184,12.4221,12.4258,12.4294,12.4331,12.4368,12.4405,12.4442,12.4479,12.4516,12.4553,12.4589,12.4626,12.4663,12.47,12.4737,12.4774,12.481,12.4847,12.4884,12.4921,12.4958,12.4994,12.5031,12.5068,12.5105,12.5142,12.5178,12.5215,12.5252,12.5289,12.5325,12.5362,12.5399,12.5435,12.5472,12.5509,12.5546,12.5582,12.5619,12.5656,12.5692,12.5729,12.5766,12.5802,12.5839,12.5876,12.5912,12.5949,12.5986,12.6022,12.6059,12.6096,12.6132,12.6169,12.6206,12.6242,12.6279,12.6315,12.6352,12.6389,12.6425,12.6462,12.6498,12.6535,12.6571,12.6608,12.6645,12.6681,12.6718,12.6754,12.6791,12.6827,12.6864,12.69,12.6937,12.6973,12.701,12.7046,12.7083,12.7119,12.7156,12.7192,12.7229,12.7265,12.7302,12.7338,12.7375,12.7411,12.7448,12.7484,12.752,12.7557,12.7593,12.763,12.7666,12.7703,12.7739,12.7775,12.7812,12.7848,12.7885,12.7921,12.7957,12.7994,12.803,12.8066,12.8103,12.8139,12.8175,12.8212,12.8248,12.8284,12.8321,12.8357,12.8393,12.843,12.8466,12.8502,12.8539,12.8575,12.8611,12.8648,12.8684,12.872,12.8756,12.8793,12.8829,12.8865,12.8901,12.8938,12.8974,12.901,12.9046,12.9083,12.9119,12.9155,12.9191,12.9227,12.9264,12.93,12.9336,12.9372,12.9408,12.9445,12.9481,12.9517,12.9553,12.9589,12.9625,12.9662,12.9698,12.9734,12.977,12.9806,12.9842,12.9878,12.9914,12.9951,12.9987,13.0023,13.0059,13.0095,13.0131,13.0167,13.0203,13.0239,13.0275,13.0311,13.0348,13.0384,13.042,13.0456,13.0492,13.0528,13.0564,13.06,13.0636,13.0672,13.0708,13.0744,13.078,13.0816,13.0852,13.0888,13.0924,13.096,13.0996,13.1032,13.1068,13.1104,13.114,13.1176,13.1212,13.1248,13.1284,13.132,13.1355,13.1391,13.1427,13.1463,13.1499,13.1535,13.1571,13.1607,13.1643,13.1679,13.1715,13.1751,13.1786,13.1822,13.1858,13.1894,13.193,13.1966,13.2002,13.2037,13.2073,13.2109,13.2145,13.2181,13.2217,13.2253,13.2288,13.2324,13.236,13.2396,13.2432,13.2467,13.2503,13.2539,13.2575,13.2611,13.2646,13.2682,13.2718,13.2754,13.2789,13.2825,13.2861,13.2897,13.2932,13.2968,13.3004,13.304,13.3075,13.3111,13.3147,13.3183,13.3218,13.3254,13.329,13.3325,13.3361,13.3397,13.3433,13.3468,13.3504,13.354,13.3575,13.3611,13.3647,13.3682,13.3718,13.3754,13.3789,13.3825,13.3861,13.3896,13.3932,13.3967,13.4003,13.4039,13.4074,13.411,13.4146,13.4181,13.4217,13.4252,13.4288,13.4324,13.4359,13.4395,13.443,13.4466,13.4501,13.4537,13.4573,13.4608,13.4644,13.4679,13.4715,13.475,13.4786,13.4821,13.4857,13.4892,13.4928,13.4963,13.4999,13.5035,13.507,13.5106,13.5141,13.5177,13.5212,13.5248,13.5283,13.5318,13.5354,13.5389,13.5425,13.546,13.5496,13.5531,13.5567,13.5602,13.5638,13.5673,13.5709,13.5744,13.5779,13.5815,13.585,13.5886,13.5921,13.5957,13.5992,13.6027,13.6063,13.6098,13.6134,13.6169,13.6204,13.624,13.6275,13.631,13.6346,13.6381,13.6417,13.6452,13.6487,13.6523,13.6558,13.6593,13.6629,13.6664,13.6699,13.6735,13.677,13.6805,13.6841,13.6876,13.6911,13.6947,13.6982,13.7017,13.7053,13.7088,13.7123,13.7158,13.7194,13.7229,13.7264,13.73,13.7335,13.737,13.7405,13.7441,13.7476,13.7511,13.7546,13.7582,13.7617,13.7652,13.7687,13.7723,13.7758,13.7793,13.7828,13.7864,13.7899,13.7934,13.7969,13.8004,13.804,13.8075,13.811,13.8145,13.818,13.8216,13.8251,13.8286,13.8321,13.8356,13.8392,13.8427,13.8462,13.8497,13.8532,13.8567,13.8603,13.8638,13.8673,13.8708,13.8743,13.8778,13.8813,13.8848,13.8884,13.8919,13.8954,13.8989,13.9024,13.9059,13.9094,13.9129,13.9165,13.92,13.9235,13.927,13.9305,13.934,13.9375,13.941,13.9445,13.948,13.9515,13.955,13.9585,13.9621,13.9656,13.9691,13.9726,13.9761,13.9796,13.9831,13.9866,13.9901,13.9936,13.9971,14.0006,14.0041,14.0076,14.0111,14.0146,14.0181,14.0216,14.0251,14.0286,14.0321,14.0356,14.0391,14.0426,14.0461,14.0496,14.0531,14.0566,14.0601,14.0636,14.0671,14.0706,14.0741,14.0776,14.0811,14.0846,14.0881,14.0915,14.095,14.0985,14.102,14.1055,14.109,14.1125,14.116,14.1195,14.123,14.1265,14.13,14.1335,14.137,14.1404,14.1439,14.1474,14.1509,14.1544,14.1579,14.1614,14.1649,14.1684,14.1718,14.1753,14.1788,14.1823,14.1858,14.1893,14.1928,14.1962,14.1997,14.2032,14.2067,14.2102,14.2137,14.2172,14.2206,14.2241,14.2276,14.2311,14.2346,14.2381,14.2415,14.245,14.2485,14.252,14.2555,14.2589,14.2624,14.2659,14.2694,14.2729,14.2763,14.2798,14.2833,14.2868,14.2903,14.2937,14.2972,14.3007,14.3042,14.3076,14.3111,14.3146,14.3181,14.3215,14.325,14.3285,14.332,14.3354,14.3389,14.3424,14.3459,14.3493,14.3528,14.3563,14.3598,14.3632,14.3667,14.3702,14.3737,14.3771,14.3806,14.3841,14.3875,14.391,14.3945,14.3979,14.4014,14.4049,14.4084,14.4118,14.4153,14.4188,14.4222,14.4257,14.4292,14.4326,14.4361,14.4396,14.443,14.4465,14.45,14.4534,14.4569,14.4604,14.4638,14.4673,14.4708,14.4742,14.4777,14.4811,14.4846,14.4881,14.4915,14.495,14.4985,14.5019,14.5054,14.5089,14.5123,14.5158,14.5192,14.5227,14.5262,14.5296,14.5331,14.5365,14.54,14.5435,14.5469,14.5504,14.5538,14.5573,14.5608,14.5642,14.5677,14.5711,14.5746,14.578,14.5815,14.585,14.5884,14.5919,14.5953,14.5988,14.6022,14.6057,14.6091,14.6126,14.6161,14.6195,14.623,14.6264,14.6299,14.6333,14.6368,14.6402,14.6437,14.6471,14.6506,14.654,14.6575,14.6609,14.6644,14.6678,14.6713,14.6747,14.6782,14.6816,14.6851,14.6885,14.692,14.6954,14.6989,14.7023,14.7058,14.7092,14.7127,14.7161,14.7196,14.723,14.7265,14.7299,14.7334,14.7368,14.7403,14.7437,14.7472,14.7506,14.754,14.7575,14.7609,14.7644,14.7678,14.7713,14.7747,14.7782,14.7816,14.785,14.7885,14.7919,14.7954,14.7988,14.8023,14.8057,14.8091,14.8126,14.816,14.8195,14.8229,14.8264,14.8298,14.8332,14.8367,14.8401,14.8436,14.847,14.8504,14.8539,14.8573,14.8608,14.8642,14.8676,14.8711,14.8745,14.8779,14.8814,14.8848,14.8883,14.8917,14.8951,14.8986,14.902,14.9054,14.9089,14.9123,14.9157,14.9192,14.9226,14.9261,14.9295,14.9329,14.9364,14.9398,14.9432,14.9467,14.9501,14.9535,14.957,14.9604,14.9638,14.9673,14.9707,14.9741,14.9776,14.981,14.9844,14.9879,14.9913,14.9947,14.9981,15.0016,15.005,15.0084,15.0119,15.0153,15.0187,15.0222,15.0256,15.029,15.0324,15.0359,15.0393,15.0427,15.0462,15.0496,15.053,15.0564,15.0599,15.0633,15.0667,15.0702,15.0736,15.077,15.0804,15.0839,15.0873,15.0907,15.0941,15.0976,15.101,15.1044,15.1078,15.1113,15.1147,15.1181,15.1215,15.125,15.1284,15.1318,15.1352,15.1387,15.1421,15.1455,15.1489,15.1524,15.1558,15.1592,15.1626,15.166,15.1695,15.1729,15.1763,15.1797,15.1831,15.1866,15.19,15.1934,15.1968,15.2003,15.2037,15.2071,15.2105,15.2139,15.2174,15.2208,15.2242,15.2276,15.231,15.2344,15.2379,15.2413,15.2447,15.2481,15.2515,15.255,15.2584,15.2618,15.2652,15.2686,15.272,15.2755,15.2789,15.2823,15.2857,15.2891,15.2925,15.296,15.2994,15.3028,15.3062,15.3096,15.313,15.3164,15.3199,15.3233,15.3267,15.3301,15.3335,15.3369,15.3403,15.3438,15.3472,15.3506,15.354,15.3574,15.3608,15.3642,15.3676,15.3711,15.3745,15.3779,15.3813,15.3847,15.3881,15.3915,15.3949,15.3983,15.4018,15.4052,15.4086,15.412,15.4154,15.4188,15.4222,15.4256,15.429,15.4324,15.4359,15.4393,15.4427,15.4461,15.4495,15.4529,15.4563,15.4597,15.4631,15.4665,15.4699,15.4733,15.4768,15.4802,15.4836,15.487,15.4904,15.4938,15.4972,15.5006,15.504,15.5074,15.5108,15.5142,15.5176,15.521,15.5244,15.5279,15.5313,15.5347,15.5381,15.5415,15.5449,15.5483,15.5517,15.5551,15.5585,15.5619,15.5653,15.5687,15.5721,15.5755,15.5789,15.5823,15.5857,15.5891,15.5925,15.5959,15.5993,15.6027,15.6061,15.6095,15.6129,15.6163,15.6197,15.6231,15.6265,15.6299,15.6333,15.6367,15.6401,15.6435,15.6469,15.6503,15.6537,15.6571,15.6605,15.6639,15.6673,15.6707,15.6741,15.6775,15.6809,15.6843,15.6877,15.6911,15.6945,15.6979,15.7013,15.7047,15.7081,15.7115,15.7149,15.7183,15.7217,15.7251,15.7285,15.7319,15.7353,15.7387,15.7421,15.7455,15.7489,15.7523,15.7557,15.7591,15.7625,15.7659,15.7693,15.7727,15.7761,15.7795,15.7829,15.7862,15.7896,15.793,15.7964,15.7998,15.8032,15.8066,15.81,15.8134,15.8168,15.8202,15.8236,15.827,15.8304,15.8338,15.8372,15.8406,15.8439,15.8473,15.8507,15.8541,15.8575,15.8609,15.8643,15.8677,15.8711,15.8745,15.8779,15.8813,15.8847,15.888,15.8914,15.8948,15.8982,15.9016,15.905,15.9084,15.9118,15.9152,15.9186,15.922,15.9253,15.9287,15.9321,15.9355,15.9389,15.9423,15.9457,15.9491,15.9525,15.9558,15.9592,15.9626,15.966,15.9694,15.9728,15.9762,15.9796,15.983,15.9863,15.9897,15.9931,15.9965,15.9999,16.0033,16.0067,16.0101,16.0134,16.0168,16.0202,16.0236,16.027,16.0304,16.0338,16.0372,16.0405,16.0439,16.0473,16.0507,16.0541,16.0575,16.0609,16.0642,16.0676,16.071,16.0744,16.0778,16.0812,16.0846,16.0879,16.0913,16.0947,16.0981,16.1015,16.1049,16.1082,16.1116,16.115,16.1184,16.1218,16.1252,16.1285,16.1319,16.1353,16.1387,16.1421,16.1455,16.1488,16.1522,16.1556,16.159,16.1624,16.1658,16.1691,16.1725,16.1759,16.1793,16.1827,16.1861,16.1894,16.1928,16.1962,16.1996,16.203,16.2063,16.2097,16.2131,16.2165,16.2199,16.2232,16.2266,16.23,16.2334,16.2368,16.2402,16.2435,16.2469,16.2503,16.2537,16.2571,16.2604,16.2638,16.2672,16.2706,16.274,16.2773,16.2807,16.2841,16.2875,16.2908,16.2942,16.2976,16.301,16.3044,16.3077,16.3111,16.3145,16.3179,16.3213,16.3246,16.328,16.3314,16.3348,16.3381,16.3415,16.3449,16.3483,16.3517,16.355,16.3584,16.3618,16.3652,16.3685,16.3719,16.3753,16.3787,16.382,16.3854,16.3888,16.3922,16.3956,16.3989,16.4023,16.4057,16.4091,16.4124,16.4158,16.4192,16.4226,16.4259,16.4293,16.4327,16.4361,16.4394,16.4428,16.4462,16.4496,16.4529,16.4563,16.4597,16.4631,16.4664,16.4698,16.4732,16.4766,16.4799,16.4833,16.4867,16.4901,16.4934,16.4968,16.5002,16.5035,16.5069,16.5103,16.5137,16.517,16.5204,16.5238,16.5272,16.5305,16.5339,16.5373,16.5406,16.544,16.5474,16.5508,16.5541,16.5575,16.5609,16.5643,16.5676,16.571,16.5744,16.5777,16.5811,16.5845,16.5879,16.5912,16.5946,16.598,16.6013,16.6047,16.6081,16.6115,16.6148,16.6182,16.6216,16.6249,16.6283,16.6317,16.6351,16.6384,16.6418,16.6452,16.6485,16.6519,16.6553,16.6586,16.662,16.6654,16.6688,16.6721,16.6755,16.6789,16.6822,16.6856,16.689,16.6923,16.6957,16.6991,16.7024,16.7058,16.7092,16.7126,16.7159,16.7193,16.7227,16.726,16.7294,16.7328,16.7361,16.7395,16.7429,16.7462,16.7496,16.753,16.7563,16.7597,16.7631,16.7664,16.7698,16.7732,16.7765,16.7799,16.7833,16.7866,16.79,16.7934,16.7968,16.8001,16.8035,16.8069,16.8102,16.8136,16.817,16.8203,16.8237,16.8271,16.8304,16.8338,16.8372,16.8405,16.8439,16.8473,16.8506,16.854,16.8573,16.8607,16.8641,16.8674,16.8708,16.8742,16.8775,16.8809,16.8843,16.8876,16.891,16.8944,16.8977,16.9011,16.9045,16.9078,16.9112,16.9146,16.9179,16.9213,16.9247,16.928,16.9314,16.9347,16.9381,16.9415,16.9448,16.9482,16.9516,16.9549,16.9583,16.9617,16.965,16.9684,16.9717,16.9751,16.9785,16.9818,16.9852,16.9886,16.9919,16.9953,16.9987,17.002,17.0054,17.0087,17.0121,17.0155,17.0188,17.0222,17.0256,17.0289,17.0323,17.0356,17.039,17.0424,17.0457,17.0491,17.0525,17.0558,17.0592,17.0625,17.0659,17.0693,17.0726,17.076,17.0794,17.0827,17.0861,17.0894,17.0928,17.0962,17.0995,17.1029,17.1063,17.1096,17.113,17.1163,17.1197,17.1231,17.1264,17.1298,17.1331,17.1365,17.1399,17.1432,17.1466,17.1499,17.1533,17.1567,17.16,17.1634,17.1667,17.1701,17.1735,17.1768,17.1802,17.1835,17.1869,17.1903,17.1936,17.197,17.2004,17.2037,17.2071,17.2104,17.2138,17.2171,17.2205,17.2239,17.2272,17.2306,17.2339,17.2373,17.2407,17.244,17.2474,17.2507,17.2541,17.2575,17.2608,17.2642,17.2675,17.2709,17.2743,17.2776,17.281,17.2843,17.2877,17.291,17.2944,17.2978,17.3011,17.3045,17.3078,17.3112,17.3146,17.3179,17.3213,17.3246,17.328,17.3313,17.3347,17.3381,17.3414,17.3448,17.3481,17.3515,17.3549,17.3582,17.3616,17.3649,17.3683,17.3716,17.375,17.3784,17.3817,17.3851,17.3884,17.3918,17.3951,17.3985,17.4019,17.4052,17.4086,17.4119,17.4153,17.4186,17.422,17.4254,17.4287,17.4321,17.4354,17.4388,17.4421,17.4455,17.4489,17.4522,17.4556,17.4589,17.4623,17.4656,17.469,17.4723,17.4757,17.4791,17.4824,17.4858,17.4891,17.4925,17.4958,17.4992,17.5025,17.5059,17.5093,17.5126,17.516,17.5193,17.5227,17.526,17.5294,17.5327,17.5361,17.5395,17.5428,17.5462,17.5495,17.5529,17.5562,17.5596,17.5629,17.5663,17.5697,17.573,17.5764,17.5797,17.5831,17.5864,17.5898,17.5931,17.5965,17.5998,17.6032,17.6066,17.6099,17.6133,17.6166,17.62,17.6233,17.6267,17.63,17.6334,17.6367,17.6401,17.6435,17.6468,17.6502,17.6535,17.6569,17.6602,17.6636,17.6669,17.6703,17.6736,17.677,17.6803,17.6837,17.6871,17.6904,17.6938,17.6971,17.7005,17.7038,17.7072,17.7105,17.7139,17.7172,17.7206,17.7239,17.7273,17.7306,17.734,17.7374,17.7407,17.7441,17.7474,17.7508,17.7541,17.7575,17.7608,17.7642,17.7675,17.7709,17.7742,17.7776,17.7809,17.7843,17.7876,17.791,17.7944,17.7977,17.8011,17.8044,17.8078,17.8111,17.8145,17.8178,17.8212,17.8245,17.8279,17.8312,17.8346,17.8379,17.8413,17.8446,17.848,17.8513,17.8547,17.858,17.8614,17.8647,17.8681,17.8714,17.8748,17.8782,17.8815,17.8849,17.8882,17.8916,17.8949,17.8983,17.9016,17.905,17.9083,17.9117,17.915,17.9184,17.9217,17.9251,17.9284,17.9318,17.9351,17.9385,17.9418,17.9452,17.9485,17.9519,17.9552,17.9586,17.9619,17.9653,17.9686,17.972,17.9753,17.9787,17.982,17.9854,17.9887,17.9921,17.9954,17.9988,18.0021,18.0055,18.0088,18.0122,18.0155,18.0189,18.0222,18.0256,18.0289,18.0323,18.0356,18.039,18.0423,18.0457,18.049,18.0524,18.0557,18.0591,18.0624,18.0658,18.0691,18.0725,18.0758,18.0792,18.0825,18.0859,18.0892],[11.2004,11.2044,11.2085,11.2126,11.2166,11.2207,11.2248,11.2288,11.2329,11.237,11.241,11.2451,11.2492,11.2532,11.2573,11.2614,11.2654,11.2695,11.2736,11.2776,11.2817,11.2858,11.2898,11.2939,11.298,11.302,11.3061,11.3102,11.3142,11.3183,11.3224,11.3264,11.3305,11.3346,11.3386,11.3427,11.3468,11.3508,11.3549,11.359,11.363,11.3671,11.3712,11.3752,11.3793,11.3834,11.3874,11.3915,11.3956,11.3996,11.4037,11.4078,11.4118,11.4159,11.42,11.424,11.4281,11.4322,11.4362,11.4403,11.4444,11.4484,11.4525,11.4566,11.4606,11.4647,11.4688,11.4728,11.4769,11.481,11.485,11.4891,11.4932,11.4972,11.5013,11.5054,11.5094,11.5135,11.5176,11.5216,11.5257,11.5297,11.5338,11.5379,11.5419,11.546,11.5501,11.5541,11.5582,11.5623,11.5663,11.5704,11.5745,11.5785,11.5826,11.5867,11.5907,11.5948,11.5989,11.6029,11.607,11.6111,11.6151,11.6192,11.6233,11.6273,11.6314,11.6354,11.6395,11.6436,11.6476,11.6517,11.6558,11.6598,11.6639,11.668,11.672,11.6761,11.6802,11.6842,11.6883,11.6923,11.6964,11.7005,11.7045,11.7086,11.7127,11.7167,11.7208,11.7249,11.7289,11.733,11.737,11.7411,11.7452,11.7492,11.7533,11.7574,11.7614,11.7655,11.7695,11.7736,11.7777,11.7817,11.7858,11.7899,11.7939,11.798,11.802,11.8061,11.8102,11.8142,11.8183,11.8224,11.8264,11.8305,11.8345,11.8386,11.8427,11.8467,11.8508,11.8548,11.8589,11.863,11.867,11.8711,11.8751,11.8792,11.8833,11.8873,11.8914,11.8955,11.8995,11.9036,11.9076,11.9117,11.9157,11.9198,11.9239,11.9279,11.932,11.936,11.9401,11.9442,11.9482,11.9523,11.9563,11.9604,11.9645,11.9685,11.9726,11.9766,11.9807,11.9847,11.9888,11.9929,11.9969,12.001,12.005,12.0091,12.0131,12.0172,12.0213,12.0253,12.0294,12.0334,12.0375,12.0415,12.0456,12.0497,12.0537,12.0578,12.0618,12.0659,12.0699,12.074,12.078,12.0821,12.0862,12.0902,12.0943,12.0983,12.1024,12.1064,12.1105,12.1145,12.1186,12.1226,12.1267,12.1308,12.1348,12.1389,12.1429,12.147,12.151,12.1551,12.1591,12.1632,12.1672,12.1713,12.1753,12.1794,12.1834,12.1875,12.1915,12.1956,12.1996,12.2037,12.2078,12.2118,12.2159,12.2199,12.224,12.228,12.2321,12.2361,12.2402,12.2442,12.2483,12.2523,12.2564,12.2604,12.2645,12.2685,12.2726,12.2766,12.2807,12.2847,12.2887,12.2928,12.2968,12.3009,12.3049,12.309,12.313,12.3171,12.3211,12.3252,12.3292,12.3333,12.3373,12.3414,12.3454,12.3495,12.3535,12.3575,12.3616,12.3656,12.3697,12.3737,12.3778,12.3818,12.3859,12.3899,12.394,12.398,12.402,12.4061,12.4101,12.4142,12.4182,12.4223,12.4263,12.4303,12.4344,12.4384,12.4425,12.4465,12.4506,12.4546,12.4586,12.4627,12.4667,12.4708,12.4748,12.4789,12.4829,12.4869,12.491,12.495,12.4991,12.5031,12.5071,12.5112,12.5152,12.5193,12.5233,12.5273,12.5314,12.5354,12.5395,12.5435,12.5475,12.5516,12.5556,12.5596,12.5637,12.5677,12.5718,12.5758,12.5798,12.5839,12.5879,12.5919,12.596,12.6,12.604,12.6081,12.6121,12.6162,12.6202,12.6242,12.6283,12.6323,12.6363,12.6404,12.6444,12.6484,12.6525,12.6565,12.6605,12.6646,12.6686,12.6726,12.6767,12.6807,12.6847,12.6888,12.6928,12.6968,12.7009,12.7049,12.7089,12.713,12.717,12.721,12.725,12.7291,12.7331,12.7371,12.7412,12.7452,12.7492,12.7533,12.7573,12.7613,12.7653,12.7694,12.7734,12.7774,12.7815,12.7855,12.7895,12.7935,12.7976,12.8016,12.8056,12.8096,12.8137,12.8177,12.8217,12.8258,12.8298,12.8338,12.8378,12.8419,12.8459,12.8499,12.8539,12.858,12.862,12.866,12.87,12.874,12.8781,12.8821,12.8861,12.8901,12.8942,12.8982,12.9022,12.9062,12.9103,12.9143,12.9183,12.9223,12.9263,12.9304,12.9344,12.9384,12.9424,12.9464,12.9505,12.9545,12.9585,12.9625,12.9665,12.9706,12.9746,12.9786,12.9826,12.9866,12.9907,12.9947,12.9987,13.0027,13.0067,13.0107,13.0148,13.0188,13.0228,13.0268,13.0308,13.0348,13.0389,13.0429,13.0469,13.0509,13.0549,13.0589,13.0629,13.067,13.071,13.075,13.079,13.083,13.087,13.091,13.0951,13.0991,13.1031,13.1071,13.1111,13.1151,13.1191,13.1231,13.1272,13.1312,13.1352,13.1392,13.1432,13.1472,13.1512,13.1552,13.1592,13.1633,13.1673,13.1713,13.1753,13.1793,13.1833,13.1873,13.1913,13.1953,13.1993,13.2033,13.2074,13.2114,13.2154,13.2194,13.2234,13.2274,13.2314,13.2354,13.2394,13.2434,13.2474,13.2514,13.2554,13.2594,13.2634,13.2674,13.2714,13.2755,13.2795,13.2835,13.2875,13.2915,13.2955,13.2995,13.3035,13.3075,13.3115,13.3155,13.3195,13.3235,13.3275,13.3315,13.3355,13.3395,13.3435,13.3475,13.3515,13.3555,13.3595,13.3635,13.3675,13.3715,13.3755,13.3795,13.3835,13.3875,13.3915,13.3955,13.3995,13.4035,13.4075,13.4115,13.4155,13.4195,13.4235,13.4275,13.4315,13.4355,13.4395,13.4435,13.4475,13.4514,13.4554,13.4594,13.4634,13.4674,13.4714,13.4754,13.4794,13.4834,13.4874,13.4914,13.4954,13.4994,13.5034,13.5074,13.5114,13.5153,13.5193,13.5233,13.5273,13.5313,13.5353,13.5393,13.5433,13.5473,13.5513,13.5553,13.5592,13.5632,13.5672,13.5712,13.5752,13.5792,13.5832,13.5872,13.5912,13.5952,13.5991,13.6031,13.6071,13.6111,13.6151,13.6191,13.6231,13.6271,13.631,13.635,13.639,13.643,13.647,13.651,13.655,13.6589,13.6629,13.6669,13.6709,13.6749,13.6789,13.6829,13.6868,13.6908,13.6948,13.6988,13.7028,13.7068,13.7107,13.7147,13.7187,13.7227,13.7267,13.7306,13.7346,13.7386,13.7426,13.7466,13.7506,13.7545,13.7585,13.7625,13.7665,13.7705,13.7744,13.7784,13.7824,13.7864,13.7904,13.7943,13.7983,13.8023,13.8063,13.8103,13.8142,13.8182,13.8222,13.8262,13.8301,13.8341,13.8381,13.8421,13.846,13.85,13.854,13.858,13.862,13.8659,13.8699,13.8739,13.8779,13.8818,13.8858,13.8898,13.8938,13.8977,13.9017,13.9057,13.9096,13.9136,13.9176,13.9216,13.9255,13.9295,13.9335,13.9375,13.9414,13.9454,13.9494,13.9533,13.9573,13.9613,13.9653,13.9692,13.9732,13.9772,13.9811,13.9851,13.9891,13.9931,13.997,14.001,14.005,14.0089,14.0129,14.0169,14.0208,14.0248,14.0288,14.0327,14.0367,14.0407,14.0446,14.0486,14.0526,14.0565,14.0605,14.0645,14.0685,14.0724,14.0764,14.0803,14.0843,14.0883,14.0922,14.0962,14.1002,14.1041,14.1081,14.1121,14.116,14.12,14.124,14.1279,14.1319,14.1359,14.1398,14.1438,14.1477,14.1517,14.1557,14.1596,14.1636,14.1676,14.1715,14.1755,14.1794,14.1834,14.1874,14.1913,14.1953,14.1993,14.2032,14.2072,14.2111,14.2151,14.2191,14.223,14.227,14.2309,14.2349,14.2389,14.2428,14.2468,14.2507,14.2547,14.2587,14.2626,14.2666,14.2705,14.2745,14.2784,14.2824,14.2864,14.2903,14.2943,14.2982,14.3022,14.3061,14.3101,14.3141,14.318,14.322,14.3259,14.3299,14.3338,14.3378,14.3417,14.3457,14.3497,14.3536,14.3576,14.3615,14.3655,14.3694,14.3734,14.3773,14.3813,14.3852,14.3892,14.3932,14.3971,14.4011,14.405,14.409,14.4129,14.4169,14.4208,14.4248,14.4287,14.4327,14.4366,14.4406,14.4445,14.4485,14.4524,14.4564,14.4603,14.4643,14.4682,14.4722,14.4761,14.4801,14.484,14.488,14.4919,14.4959,14.4998,14.5038,14.5077,14.5117,14.5156,14.5196,14.5235,14.5275,14.5314,14.5354,14.5393,14.5433,14.5472,14.5512,14.5551,14.5591,14.563,14.5669,14.5709,14.5748,14.5788,14.5827,14.5867,14.5906,14.5946,14.5985,14.6025,14.6064,14.6104,14.6143,14.6182,14.6222,14.6261,14.6301,14.634,14.638,14.6419,14.6459,14.6498,14.6537,14.6577,14.6616,14.6656,14.6695,14.6735,14.6774,14.6814,14.6853,14.6892,14.6932,14.6971,14.7011,14.705,14.7089,14.7129,14.7168,14.7208,14.7247,14.7287,14.7326,14.7365,14.7405,14.7444,14.7484,14.7523,14.7562,14.7602,14.7641,14.7681,14.772,14.7759,14.7799,14.7838,14.7878,14.7917,14.7956,14.7996,14.8035,14.8075,14.8114,14.8153,14.8193,14.8232,14.8272,14.8311,14.835,14.839,14.8429,14.8468,14.8508,14.8547,14.8587,14.8626,14.8665,14.8705,14.8744,14.8783,14.8823,14.8862,14.8901,14.8941,14.898,14.902,14.9059,14.9098,14.9138,14.9177,14.9216,14.9256,14.9295,14.9334,14.9374,14.9413,14.9452,14.9492,14.9531,14.9571,14.961,14.9649,14.9689,14.9728,14.9767,14.9807,14.9846,14.9885,14.9925,14.9964,15.0003,15.0043,15.0082,15.0121,15.0161,15.02,15.0239,15.0279,15.0318,15.0357,15.0397,15.0436,15.0475,15.0514,15.0554,15.0593,15.0632,15.0672,15.0711,15.075,15.079,15.0829,15.0868,15.0908,15.0947,15.0986,15.1026,15.1065,15.1104,15.1143,15.1183,15.1222,15.1261,15.1301,15.134,15.1379,15.1419,15.1458,15.1497,15.1536,15.1576,15.1615,15.1654,15.1694,15.1733,15.1772,15.1811,15.1851,15.189,15.1929,15.1969,15.2008,15.2047,15.2086,15.2126,15.2165,15.2204,15.2244,15.2283,15.2322,15.2361,15.2401,15.244,15.2479,15.2518,15.2558,15.2597,15.2636,15.2676,15.2715,15.2754,15.2793,15.2833,15.2872,15.2911,15.295,15.299,15.3029,15.3068,15.3107,15.3147,15.3186,15.3225,15.3264,15.3304,15.3343,15.3382,15.3421,15.3461,15.35,15.3539,15.3578,15.3618,15.3657,15.3696,15.3735,15.3775,15.3814,15.3853,15.3892,15.3932,15.3971,15.401,15.4049,15.4089,15.4128,15.4167,15.4206,15.4245,15.4285,15.4324,15.4363,15.4402,15.4442,15.4481,15.452,15.4559,15.4599,15.4638,15.4677,15.4716,15.4755,15.4795,15.4834,15.4873,15.4912,15.4952,15.4991,15.503,15.5069,15.5108,15.5148,15.5187,15.5226,15.5265,15.5305,15.5344,15.5383,15.5422,15.5461,15.5501,15.554,15.5579,15.5618,15.5657,15.5697,15.5736,15.5775,15.5814,15.5853,15.5893,15.5932,15.5971,15.601,15.6049,15.6089,15.6128,15.6167,15.6206,15.6245,15.6285,15.6324,15.6363,15.6402,15.6441,15.6481,15.652,15.6559,15.6598,15.6637,15.6677,15.6716,15.6755,15.6794,15.6833,15.6872,15.6912,15.6951,15.699,15.7029,15.7068,15.7108,15.7147,15.7186,15.7225,15.7264,15.7304,15.7343,15.7382,15.7421,15.746,15.7499,15.7539,15.7578,15.7617,15.7656,15.7695,15.7734,15.7774,15.7813,15.7852,15.7891,15.793,15.797,15.8009,15.8048,15.8087,15.8126,15.8165,15.8205,15.8244,15.8283,15.8322,15.8361,15.84,15.844,15.8479,15.8518,15.8557,15.8596,15.8635,15.8675,15.8714,15.8753,15.8792,15.8831,15.887,15.8909,15.8949,15.8988,15.9027,15.9066,15.9105,15.9144,15.9184,15.9223,15.9262,15.9301,15.934,15.9379,15.9418,15.9458,15.9497,15.9536,15.9575,15.9614,15.9653,15.9693,15.9732,15.9771,15.981,15.9849,15.9888,15.9927,15.9967,16.0006,16.0045,16.0084,16.0123,16.0162,16.0202,16.0241,16.028,16.0319,16.0358,16.0397,16.0436,16.0475,16.0515,16.0554,16.0593,16.0632,16.0671,16.071,16.0749,16.0789,16.0828,16.0867,16.0906,16.0945,16.0984,16.1023,16.1063,16.1102,16.1141,16.118,16.1219,16.1258,16.1297,16.1337,16.1376,16.1415,16.1454,16.1493,16.1532,16.1571,16.161,16.165,16.1689,16.1728,16.1767,16.1806,16.1845,16.1884,16.1923,16.1963,16.2002,16.2041,16.208,16.2119,16.2158,16.2197,16.2237,16.2276,16.2315,16.2354,16.2393,16.2432,16.2471,16.251,16.2549,16.2589,16.2628,16.2667,16.2706,16.2745,16.2784,16.2823,16.2862,16.2902,16.2941,16.298,16.3019,16.3058,16.3097,16.3136,16.3175,16.3215,16.3254,16.3293,16.3332,16.3371,16.341,16.3449,16.3488,16.3527,16.3567,16.3606,16.3645,16.3684,16.3723,16.3762,16.3801,16.384,16.388,16.3919,16.3958,16.3997,16.4036,16.4075,16.4114,16.4153,16.4193,16.4232,16.4271,16.431,16.4349,16.4388,16.4427,16.4466,16.4506,16.4545,16.4583,16.4623,16.4662,16.4701,16.474,16.4779,16.4818,16.4858,16.4897,16.4936,16.4975,16.5014,16.5053,16.5092,16.5131,16.517,16.5209,16.5249,16.5288,16.5327,16.5366,16.5405,16.5444,16.5483,16.5522,16.5561,16.5601,16.564,16.5679,16.5718,16.5757,16.5796,16.5835,16.5874,16.5913,16.5953,16.5992,16.6031,16.607,16.6109,16.6148,16.6187,16.6226,16.6265,16.6304,16.6344,16.6383,16.6422,16.6461,16.65,16.6539,16.6578,16.6617,16.6656,16.6696,16.6735,16.6774,16.6813,16.6852,16.6891,16.693,16.6969,16.7008,16.7048,16.7087,16.7126,16.7165,16.7204,16.7243,16.7282,16.7321,16.736,16.7399,16.7439,16.7478,16.7517,16.7556,16.7595,16.7634,16.7673,16.7712,16.7751,16.7791,16.783,16.7869,16.7908,16.7947,16.7986,16.8025,16.8064,16.8103,16.8142,16.8182,16.8221,16.826,16.8299,16.8338,16.8377,16.8416,16.8455,16.8494,16.8534,16.8572,16.8612,16.8651,16.869,16.8729,16.8768,16.8807,16.8846,16.8885,16.8924,16.8964,16.9003,16.9042,16.9081,16.912,16.9159,16.9198,16.9237,16.9276,16.9316,16.9355,16.9394,16.9433,16.9472,16.9511,16.955,16.9589,16.9629,16.9668,16.9707,16.9746,16.9785,16.9824,16.9863,16.9902,16.9941,16.998,17.002,17.0059,17.0098,17.0137,17.0176,17.0215,17.0254,17.0293,17.0332,17.0372,17.0411,17.045,17.0489,17.0528,17.0567,17.0606,17.0645,17.0684,17.0723,17.0763,17.0802,17.0841,17.088,17.0919,17.0958,17.0997,17.1036,17.1075,17.1115,17.1154,17.1193,17.1232,17.1271,17.131,17.1349,17.1388,17.1427,17.1466,17.1506,17.1545,17.1584,17.1623,17.1662,17.1702,17.174,17.1779,17.1818,17.1858,17.1897,17.1936,17.1975,17.2014,17.2053,17.2092,17.2131,17.217,17.221,17.2249,17.2288,17.2327,17.2366,17.2405,17.2444,17.2483,17.2522,17.2562,17.2601,17.264,17.2679,17.2718,17.2757,17.2796,17.2835,17.2874,17.2913,17.2953,17.2992,17.3031,17.307,17.3109,17.3148,17.3187,17.3227,17.3266,17.3305,17.3344,17.3383,17.3422,17.3461,17.35,17.3539,17.3579,17.3618,17.3657,17.3696,17.3735,17.3774,17.3813,17.3852,17.3891,17.393,17.397,17.4009,17.4048,17.4087,17.4126,17.4165,17.4204,17.4243,17.4282,17.4322,17.4361,17.44,17.4439,17.4478,17.4517,17.4557,17.4596,17.4635,17.4674,17.4713,17.4752,17.4791,17.483,17.487,17.4909,17.4948,17.4987,17.5026,17.5065,17.5104,17.5143,17.5182,17.5222,17.5261,17.53,17.5339,17.5378,17.5417,17.5456,17.5495,17.5535,17.5574,17.5613,17.5652,17.5691,17.573,17.5769,17.5808,17.5848,17.5887,17.5926,17.5965,17.6004,17.6043,17.6082,17.6121,17.6161,17.62,17.6239,17.6278,17.6317,17.6356,17.6395,17.6435,17.6474,17.6513,17.6552,17.6591,17.663,17.6669,17.6708,17.6748,17.6787,17.6826,17.6865,17.6904,17.6943,17.6982,17.7022,17.7061,17.71,17.7139,17.7178,17.7217,17.7256,17.7295,17.7335,17.7374,17.7413,17.7452,17.7491,17.753,17.7569,17.7609,17.7648,17.7687,17.7726,17.7765,17.7804,17.7843,17.7883,17.7922,17.7961,17.8,17.8039,17.8078,17.8117,17.8157,17.8196,17.8235,17.8274,17.8313,17.8352,17.8391,17.8431,17.847,17.8509,17.8548,17.8587,17.8626,17.8665,17.8705,17.8744,17.8783,17.8822,17.8861,17.89,17.8939,17.8979,17.9018,17.9057,17.9096,17.9135,17.9174,17.9213,17.9253,17.9292,17.9331,17.937,17.9409,17.9448,17.9488,17.9527,17.9566,17.9605,17.9644,17.9683,17.9722,17.9762,17.9801,17.984,17.9879,17.9918,17.9957,17.9997,18.0036,18.0075,18.0114,18.0153,18.0192,18.0231,18.0271,18.031,18.0349,18.0388,18.0427,18.0466,18.0506,18.0545,18.0584,18.0623,18.0662,18.0701,18.0741,18.078,18.0819,18.0858,18.0897,18.0936,18.0976,18.1015,18.1054,18.1093,18.1132,18.1171,18.1211,18.125,18.1289,18.1328,18.1367,18.1406,18.1446,18.1485,18.1524,18.1563,18.1602,18.1641,18.1681,18.172,18.1759,18.1798,18.1837,18.1876,18.1916,18.1955,18.1994,18.2033,18.2072,18.2111,18.2151,18.219,18.2229,18.2268,18.2307,18.2347,18.2386,18.2425,18.2464,18.2503,18.2542,18.2582,18.2621,18.266,18.2699,18.2738,18.2778,18.2817,18.2856,18.2895,18.2934,18.2973,18.3013,18.3052,18.3091,18.313,18.3169,18.3209,18.3248,18.3287,18.3326,18.3365,18.3404,18.3444,18.3483,18.3522,18.3561,18.36,18.364,18.3679,18.3718,18.3757,18.3796,18.3836,18.3875,18.3914,18.3953,18.3992,18.4032,18.4071,18.411,18.4149,18.4188,18.4227,18.4267,18.4306,18.4345,18.4384,18.4423,18.4463,18.4502,18.4541,18.458,18.4619,18.4659,18.4698,18.4737,18.4776,18.4815,18.4855,18.4894,18.4933,18.4972,18.5011,18.5051,18.509,18.5129,18.5168,18.5207,18.5247,18.5286,18.5325,18.5364,18.5404,18.5443,18.5482,18.5521,18.556,18.56,18.5639,18.5678,18.5717,18.5756,18.5796,18.5835,18.5874,18.5913,18.5952,18.5992,18.6031,18.607,18.6109,18.6149,18.6188,18.6227,18.6266,18.6305,18.6345,18.6384,18.6423,18.6462,18.6501,18.6541,18.658,18.6619,18.6658,18.6698,18.6737,18.6776,18.6815,18.6854,18.6894,18.6933,18.6972,18.7011,18.7051,18.709,18.7129,18.7168,18.7208,18.7247,18.7286,18.7325,18.7364,18.7404,18.7443,18.7482,18.7521,18.7561,18.76,18.7639,18.7678,18.7717,18.7757,18.7796,18.7835,18.7874,18.7914,18.7953,18.7992,18.8031,18.8071,18.811,18.815,18.8189,18.8228,18.8267,18.8306,18.8346,18.8385,18.8424,18.8463,18.8502,18.8541,18.8581,18.862,18.8659,18.8699,18.8738,18.8777,18.8816,18.8856,18.8894,18.8934,18.8973,18.9012,18.9051,18.9091,18.913,18.9169,18.9209,18.9248,18.9287,18.9326,18.9366,18.9405,18.9444,18.9483,18.9523,18.9562,18.9601,18.964,18.968,18.9719,18.9758,18.9797,18.9837,18.9876,18.9915,18.9954,18.9994,19.0033,19.0072,19.0112,19.0151,19.019,19.0229,19.0269,19.0308,19.0347,19.0386,19.0426,19.0465,19.0504,19.0543,19.0583,19.0622,19.0661,19.07,19.074,19.0779,19.0818,19.0858,19.0897,19.0936,19.0975,19.1015,19.1054,19.1093,19.1132,19.1172,19.1211,19.125,19.129,19.1329,19.1368,19.1407,19.1447,19.1486,19.1525,19.1564,19.1604,19.1643,19.1682,19.1722,19.1761,19.18,19.1839,19.1879,19.1918,19.1957,19.1997,19.2036,19.2075,19.2114,19.2154,19.2193,19.2232,19.2271,19.2311,19.235,19.2389,19.2429,19.2468,19.2507,19.2547,19.2586,19.2625,19.2664,19.2704,19.2743,19.2782,19.2822,19.2861,19.29,19.2939,19.2979,19.3018,19.3057,19.3097,19.3136,19.3175,19.3214,19.3254,19.3293,19.3332,19.3372,19.3411,19.345,19.349,19.3529,19.3568,19.3607,19.3647,19.3686,19.3725,19.3765,19.3804,19.3843,19.3883,19.3922,19.3961,19.4001,19.404,19.4079,19.4118,19.4158,19.4197,19.4236,19.4276,19.4315,19.4354,19.4394,19.4433,19.4472,19.4512,19.4551,19.459,19.463,19.4669,19.4708,19.4747,19.4787,19.4826,19.4865,19.4905,19.4944,19.4983,19.5023,19.5062,19.5101,19.5141,19.518,19.5219,19.5259,19.5298,19.5337,19.5377,19.5416,19.5455,19.5495,19.5534,19.5573,19.5613,19.5652,19.5691,19.5731,19.577,19.5809,19.5849,19.5888,19.5927,19.5966,19.6006,19.6045,19.6084,19.6124,19.6163,19.6202,19.6242,19.6281,19.6321,19.636,19.6399,19.6439,19.6478,19.6517,19.6557,19.6596,19.6635,19.6675,19.6714,19.6753,19.6793,19.6832,19.6871,19.6911,19.695,19.6989,19.7029,19.7068,19.7107,19.7147,19.7186,19.7225,19.7265,19.7304,19.7343,19.7383,19.7422,19.7461,19.7501,19.754,19.758,19.7619,19.7658,19.7698,19.7737,19.7776,19.7816,19.7855,19.7894,19.7934,19.7973,19.8012,19.8052,19.8091,19.8131,19.817,19.8209,19.8249,19.8288,19.8327,19.8367,19.8406,19.8445,19.8485,19.8524,19.8563,19.8603,19.8642,19.8682,19.8721,19.876,19.88,19.8839,19.8878,19.8918,19.8957,19.8997,19.9036,19.9075,19.9115,19.9154,19.9193,19.9233,19.9272,19.9312,19.9351,19.939,19.943,19.9469,19.9508,19.9548,19.9587,19.9627,19.9666,19.9705,19.9745,19.9784,19.9823,19.9863,19.9902,19.9942,19.9981,20.002,20.006,20.0099,20.0139,20.0178,20.0217,20.0257,20.0296,20.0335,20.0375,20.0414,20.0454,20.0493,20.0532,20.0572,20.0611,20.0651,20.069,20.0729,20.0769,20.0808,20.0848,20.0887,20.0926,20.0966,20.1005,20.1045,20.1084,20.1123,20.1163,20.1202,20.1242,20.1281,20.132,20.136,20.1399,20.1439,20.1478,20.1517,20.1557,20.1596,20.1636,20.1675,20.1714,20.1754,20.1793,20.1833,20.1872,20.1911,20.1951,20.199,20.203,20.2069,20.2108,20.2148,20.2187,20.2227,20.2266,20.2306,20.2345,20.2384,20.2424,20.2463,20.2503,20.2542,20.2581,20.2621,20.266,20.27,20.2739,20.2779,20.2818,20.2857,20.2897,20.2936,20.2976,20.3015]]}};
  var tierVisible = { p: true, s: true };

  /* Filtro global da base do ligante (2026-09-28): 'todos' ou 'portland'.
     Aplica-se a tudo o que lê currentData() -- KPI de pares, dispersão,
     legenda, forest e contagens de estrato. Não se aplica ao funil (conta
     artigos, não traços) nem ao gráfico de unidades (contagens brutas de
     dados_fck). */
  var BASE_KEY = 'kl-meta-base';
  var baseFilter = 'todos';
  try {
    var qBase = new URLSearchParams(window.location.search).get('base');
    var sBase = qBase || window.localStorage.getItem(BASE_KEY);
    if (sBase === 'portland' || sBase === 'todos') baseFilter = sBase;
  } catch (e) {}

  function baseMatches(d) {
    return baseFilter === 'todos' || d[5] === 'P';
  }

  /* Cenário do CO₂ (2026-10-07, pedido da Kie): 'sem' (bruto, sem descontos)
     ou 'com' (com os descontos que o próprio artigo aplica: carga evitada,
     carbonatação, carbono biogénico, módulo D). d[6] = CO₂ com desconto (null =
     o artigo não declara desconto, vale o bruto); d[7] = 1 quando o artigo só
     publica o valor com desconto: esse par sai do cenário 'sem' e só entra no
     'com' (decisão da Kie, 2026-10-07; F9 em DECISOES_METANALISE.md). */
  var CO2_KEY = 'kl-meta-co2';
  var co2Scenario = 'sem';
  try {
    var qCo2 = new URLSearchParams(window.location.search).get('co2');
    var sCo2 = qCo2 || window.localStorage.getItem(CO2_KEY);
    if (sCo2 === 'sem' || sCo2 === 'com') co2Scenario = sCo2;
  } catch (e) {}

  function withScenario(d) {
    if (co2Scenario !== 'com' || d[6] === null || d[6] === undefined || d[6] === d[1]) return d;
    var c = d.slice();
    c[1] = d[6];
    return c;
  }

  function scenarioMatches(d) {
    return co2Scenario === 'com' || d[7] !== 1;
  }

  /* Indicador do forest por família (Kie, 2026-10-16, F25): 'ci' (Damineli,
     CO₂ ÷ fck) ou 'cit' (ci_t = ci ÷ vida útil de projeto, F22). d[9] = vida
     útil declarada pelo próprio artigo (null = sem vida útil): no modo ci_t
     esses pares saem do gráfico. ?forest=cit no URL. */
  var FOREST_KEY = 'kl-meta-forest';
  var forestMetric = 'ci';
  /* F33 (Kiê, 2026-10-17): o ci_t existe em todos os pares. 'cit' usa a vida útil da hierarquia (d[9]; d[10] =
     fonte: d declarada pelo estudo, c citada, n norma pela aplicação, p norma sem aplicação = 50 anos);
     'citf', 'citm' e 'citn' são sensibilidades com a vida útil média da família (VIDA_FAM): valores vindos
     dos estudos, só os de base «modelo» e só os de base «norma». */
  var METRICS = ['ci', 'cit', 'citf', 'citm', 'citn'];
  var VIDA_FAM_KEY = { citf: 'fam', citm: 'mod', citn: 'nor' };
  try {
    var qFor = new URLSearchParams(window.location.search).get('forest');
    var sFor = qFor || window.localStorage.getItem(FOREST_KEY);
    if (METRICS.indexOf(sFor) >= 0) forestMetric = sFor;
  } catch (e) {}

  /* vida útil de um par no indicador escolhido (null = não se aplica) */
  function vidaDoPar(d) {
    if (forestMetric === 'cit') return d[9] || null;
    var m = VIDA_FAM[d[2]] || VIDA_FAM._g;
    return (m && m[VIDA_FAM_KEY[forestMetric]]) || null;
  }

  function currentData() {
    return DATA.filter(function (d) {
      return tierVisible[d[3]] && baseMatches(d) && scenarioMatches(d);
    }).map(withScenario);
  }

  /* Contagem viva das 4 etapas da triagem (articles_final.xlsx, coluna
     status_triagem + colunas E1_, E2_, E3_ e E4_ — revisao-sistematica-
     literatura). Atualizar à mão sempre que um PR mudar esses totais
     (mesmo espírito de KPI_VALUES abaixo, snapshot manual, não
     dado ao vivo). universo = todo o banco (5.093 registos, incluindo
     duplicatas e sem-acesso); da Etapa 1 em diante contam-se só linhas
     com status_triagem diferente de Duplicado (desde 2026-09-27: antes
     entravam 6-7 duplicatas com E1 preenchido); cada etapa seguinte é
     sempre um subconjunto Aceito da anterior. e4.principal + e4.sensibilidade = e4.n = os 466
     artigos Elegíveis (2 terços de melhor qualidade formam o resultado
     principal); as 58 revisões sem ACV própria que também sobrevivem à
     Etapa 3 ficam fora desta barra — ver funnelRevisaoNote. */
  var FUNNEL = [
    { key: 'universo', n: 5093 },
    { key: 'e1', n: 2191 },
    { key: 'e2', n: 542 },
    { key: 'e3', n: 524 },
    { key: 'e4', n: 466, principal: 362, sensibilidade: 104 }
  ];

  /* Registos por base de dados, antes da remoção de duplicatas -- mesmos
     números do slide 22 de /ppt/dissertacao/ (nomes das bases são próprios,
     não traduzidos por idioma). Soma = 5.093 = FUNNEL[0].n. Snapshot manual
     das buscas originais, não recalculado a cada corrida (não vive em
     articles_final.xlsx com uma coluna própria) -- atualizar à mão só se as
     buscas forem refeitas. Exibido dentro do detalhe da etapa "universo",
     ordenado do maior para o menor (pedido da Kie, 2026-09-12) -- o slide
     mostra a ordem inversa (menor para maior). */
  var DB_SOURCES = [
    { label: 'Web of Science', n: 1917 },
    { label: 'Scopus', n: 1427 },
    { label: 'Engineering Village', n: 763 },
    { label: 'MDPI', n: 475 },
    { label: 'Science Direct', n: 411 },
    { label: 'BDTD', n: 72 },
    { label: 'SciELO', n: 28 }
  ];

  /* Checklist de qualidade da Etapa 4 -- QA-QF em vigor (0/0,5/1,0 cada,
     máximo 6,0), QG proposto em 2026-09-12 (ver CRITERIOS_E_NUANCES_RSL.md
     no repositório da RSL) e ainda não pontuado em nenhuma linha -- por
     isso `proposto: true` só nele, para o site marcar visualmente que é
     diferente dos outros seis. Rótulo e descrição de cada item vivem em
     COPY[lang].qualityCriteria, por serem texto traduzido. */
  var QUALITY_CRITERIA = [
    { key: 'QA' },
    { key: 'QB' },
    { key: 'QC' },
    { key: 'QD' },
    { key: 'QE' },
    { key: 'QF' },
    { key: 'QG' }
  ];

  var COPY = {
    PT: {
      kicker: 'PESQUISA · PAINEL AO VIVO',
      title: 'Pegada de carbono × resistência: a metanálise da dissertação',
      lead: 'Este painel acompanha, em tempo real, a extração de dados da revisão sistemática de literatura por trás da minha dissertação — comparando resistência à compressão e pegada de carbono em concretos de baixo carbono, agregado reciclado e UHPC. Os números mudam conforme a leitura de cada artigo avança.',
      navBack: '← kielima.com',
      navDb: 'Banco de dados',
      navPrisma: 'Fluxograma PRISMA',
      kpiFunilLabel: 'artigos aceitos (passaram as 4 etapas)',
      kpiQualidadeLabel: 'dos quais de melhor qualidade (≥ 4,0)',
      kpiParesLabel: 'pares resistência × CO₂ extraídos',
      kpiVidaLabel: 'com vida útil de projeto declarada',
      kpiReleituraLabel: 'estudos com par na metanálise',
      kpiCompletoLabel: 'dos artigos aceitos com resistência e CO₂ já extraídos',
      funnelLabel: 'TRIAGEM',
      funnelTitle: 'O funil da triagem: de 5.093 registos a 466 artigos',
      funnelP: 'A revisão sistemática passa por quatro etapas antes de um artigo entrar na metanálise: metadados, leitura do PDF completo, restrição geográfica do material e, por fim, qualidade metodológica. Cada barra mostra quantos artigos sobrevivem a cada etapa, a partir do banco completo de registos recolhidos nas buscas.',
      funnelStages: {
        universo: 'Banco completo (buscas + duplicatas removidas)',
        e1: 'Etapa 1 — metadados (ano, tipo de documento, material moldável, aplicação em construção)',
        e2: 'Etapa 2 — leitura do PDF completo (resistência à compressão e CO₂/ACV declarados)',
        e3: 'Etapa 3 — material não geograficamente restrito',
        e4: 'Etapa 4 — qualidade metodológica (resultado final)'
      },
      funnelRevisaoNote: 'Mais 58 artigos são revisões sem avaliação de ciclo de vida própria — não alimentam o indicador ci, mas continuam na base como ramo de citação do PRISMA: candidatos a fontes primárias descobertas pelas revisões que as citam.',
      funnelToggleHint: 'toque numa etapa para ver os critérios de exclusão',
      funnelDbChartTitle: 'Registos por base de dados, antes da remoção de duplicatas',
      qualityCriteriaProposto: 'proposto — ainda não pontuado',
      qualityCriteria: {
        QA: { label: 'Unidade funcional', desc: 'A unidade funcional está declarada e é inequívoca.' },
        QB: { label: 'Método de análise', desc: 'O método de avaliação de impacto (LCIA) está nomeado.' },
        QC: { label: 'Fonte dos dados', desc: 'A base de inventário está nomeada.' },
        QD: { label: 'Vida útil', desc: 'A vida útil está declarada (entra na unidade funcional do indicador ci_t).' },
        QE: { label: 'Fronteira do sistema', desc: 'O que está dentro e fora do sistema está definido (ex.: cradle-to-gate, cradle-to-grave).' },
        QF: { label: 'Emparelhamento CO₂↔resistência', desc: 'Os dois números do quociente ci pertencem à mesma mistura, não a misturas ou recortes diferentes.' },
        QG: { label: 'Dispersão/intervalo de confiança declarado', desc: 'O artigo dá meio de calcular um intervalo de confiança do ci daquela mistura — só conta dispersão medida pelo próprio artigo, nunca citada de outro estudo.' }
      },
      funnelDetails: {
        universo: '5.093 registos recolhidos nas buscas. 2.630 (51,6%) eram duplicados, removidos antes de qualquer triagem. 1.932 foram rejeitados ao longo das quatro etapas seguintes — ver o detalhe em cada barra abaixo. 7 nunca tiveram o texto completo disponível (sem acesso). Os 528 restantes — 470 elegíveis + 58 revisões sem ACV própria — chegam todos à Etapa 4.',
        e1: 'Dos 2.463 registos avaliados nos metadados (ano, tipo de documento, material moldável, aplicação em construção), 2.191 foram aceites. Os 272 excluídos falharam por: aplicação em construção (190), material não moldável (71), tipo de documento (9), ano de publicação (1) — um registo pode falhar mais de um critério.',
        e2: 'Dos 2.185 artigos com PDF lido na íntegra, 542 foram aceites. Dos 1.643 excluídos: 1.303 não relatavam resistência à compressão própria pareável a um CO₂ próprio, 442 não relatavam CO₂/ACV com resultado absoluto — alguns falham nos dois critérios.',
        e3: 'Dos 538 artigos avaliados quanto à restrição geográfica do material, 524 foram aceites; 14 foram excluídos por o material principal ser geograficamente restrito (ex.: resíduo de produção regional concentrada).',
        e4: 'Dos 524 artigos avaliados na Etapa 4 (checklist de 7 itens, 0 a 7 pontos): 362 formam o resultado principal (score ≥ 4,0), 104 entram só na análise de sensibilidade (score < 4,0), e 58 são revisões sem avaliação de ciclo de vida própria — não pontuam para o indicador ci, mas alimentam o ramo de citação do PRISMA (fontes primárias descobertas por essas revisões).'
      },
      tierLabel: 'ESTRATIFICAÇÃO POR QUALIDADE',
      tierTitle: 'Resultado principal × análise de sensibilidade',
      tierP: 'A Etapa 4 pontua a qualidade de cada artigo aceite (0–7, sete itens). Os dois terços de melhor pontuação formam o resultado principal da metanálise; o terço mais fraco continua aceite, mas só entra na análise de sensibilidade. Ligue e desligue cada grupo na barra fixa do topo («Qualidade») para comparar.',
      tierPrincipal: 'Dois terços de melhor qualidade (score ≥ 4,0)',
      tierSensibilidade: 'Terço mais fraco — só sensibilidade (score < 4,0)',
      tierBarLabel: 'QUALIDADE',
      tierPrincipalCurto: 'Melhor qualidade (≥ 4,0)',
      tierSensCurto: 'Terço mais fraco (< 4,0)',
      baseLabel: 'BASE DO LIGANTE',
      baseTodos: 'Todos os materiais',
      basePortland: 'Só cimento Portland',
      co2Label: 'CO₂ DOS ARTIGOS',
      co2Sem: 'Sem desconto',
      co2Com: 'Com desconto',
      co2Note: 'Alguns artigos descontam do CO₂ do betão créditos que não são da produção: carga evitada (cimento, agregado ou aterro que deixam de existir), carbonatação ao longo da vida, carbono biogénico armazenado ou reciclagem no fim de vida (módulo D). «Sem desconto» mostra o CO₂ bruto de cada traço; «Com desconto» aplica os descontos que o próprio artigo declara (o número ao lado conta os traços que mudam). Quando o artigo só publica o valor já com desconto, esse traço fica de fora em «Sem desconto» e só aparece em «Com desconto».',
      baseNote: 'Filtra a página inteira pelo ligante de cada traço. «Cimento Portland» inclui cimentos compostos, substituição parcial do cimento por adições (cinza volante, escória, argila calcinada, sílica ativa), UHPC, betão armado e betão com agregado reciclado. Ficam de fora os traços sem clínquer Portland como ligante principal: geopolímeros e ligantes álcali-ativados, sulfoaluminato de cálcio, cimentos de magnésio, compósitos de gesso e madeira. O funil conta artigos, não traços, e não muda com o filtro; o mesmo vale para o gráfico de unidades.',
      scatterTitle: 'Resistência × pegada de carbono',
      scatterP: '{N} pares comparáveis por m³ de material — traços/formulações cujo valor absoluto de CO₂ e resistência à compressão são publicados pelo próprio artigo, na mesma tabela. Totais de estrutura inteira (edifício, ponte) ficam fora, por não terem a mesma unidade de análise.',
      scatterXLabel: 'resistência à compressão (MPa)',
      scatterYLabel: 'CO₂ (kg/m³)',
      forestTitle: 'ci por família de material',
      forestP: 'ci = CO₂ ÷ resistência, em kg CO₂-eq por m³·MPa — quanto menor, mais eficiente o material por unidade de resistência entregue. Ponto contra ponto no gráfico acima.',
      forestToggleHint: 'toque numa família para ver os estudos que a compõem',
      forestTitleCit: 'ci_t por família de material',
      forestPCit: 'ci_t = ci ÷ vida útil, em kg CO₂-eq por m³·MPa·ano — quanto menor, menos carbono por unidade de resistência e por ano de serviço. Todos os pares têm ci_t: a vida útil é assumida por nós quando o artigo não a declara ({n} de {total} pares neste filtro).',
      forestP_cit: 'Vida útil pela hierarquia: declarada pelo estudo, senão citada por ele, senão a de projecto da norma conforme a aplicação (EN 1990, NBR 15575) e, sem aplicação identificável, 50 anos.',
      forestP_citf: 'Sensibilidade: vida útil média da família (valores vindos dos estudos, um voto por estudo).',
      forestP_citm: 'Sensibilidade: vida útil média da família só com os valores calculados pelos próprios estudos (modelo ou ensaio de durabilidade).',
      forestP_citn: 'Sensibilidade: vida útil média da família só com valores de norma (a declarada ou citada por norma e, sem ela, a norma conforme a aplicação).',
      forestMetricCi: 'ci',
      forestMetricCit: 'ci_t (hierarquia)',
      forestMetric_citf: 'ci_t · média da família',
      forestMetric_citm: 'ci_t · família, só modelos',
      forestMetric_citn: 'ci_t · família, só normas',
      forestAnos: 'anos',
      forestLegModelo: 'estimativa do modelo multinível com IC 95%',
      forestLegMediana: 'mediana dos pares',
      forestLegIP: 'intervalo de predição 95% (todos os materiais)',
      forestModeloNota: 'O losango é a média ponderada do modelo multinível (rma.mv, REML, pacote metafor do R; estudos e traços como efeitos aleatórios), recalculada para os filtros escolhidos; a barra é o seu intervalo de confiança de 95%. O círculo vazio é a mediana dos pares e o quadrado vazio a média simples (sem pesos); ligam-se e desligam-se na legenda. Modelo de {data}.',
      forestSemModelo: 'sem estimativa do modelo para esta família neste filtro (poucos estudos)',
      forestTipMediana: 'mediana',
      forestTipIP: 'intervalo de predição 95%',
      forestLegMedia: 'média simples dos pares',
      forestTipMedia: 'média simples',
      forestMarcasAria: 'Marcas a mostrar no forest',
      forestOverall: 'TODOS OS MATERIAIS',
      forestSemLabel: 'estudo sem citação disponível',
      subfamLang: 'pt',
      subfamInfoLabel: 'O que é esta subfamília (norma de referência)',
      baseInfoLabel: 'O que conta em cada opção da base do ligante',
      co2InfoLabel: 'O que é o CO₂ sem e com desconto',
      noteTitle: 'Sobre o indicador',
      noteP: 'O desfecho oficial desta metanálise é ci_t = ci ÷ vida útil de projeto (kg CO₂-eq por m³·MPa·ano). A vida útil só é premissa declarada pelo próprio artigo em 118 dos 466 artigos (25%), por isso o painel mostra o indicador ci, que cobre todos os pares; o ci_t é estimado à parte no subconjunto com vida útil (média 0,163 kg CO₂-eq por m³·MPa·ano, 91 estudos). Metodologia de Damineli et al. (2010). Um modelo de efeitos aleatórios multinível (REML) trata cada formulação como observação própria, aninhada no estudo de origem.',
      footerCite: 'Parte da dissertação de mestrado em Sistemas de Infraestrutura Urbana (PUC-Campinas), sobre Avaliação de Ciclo de Vida do concreto de ultra alto desempenho (UHPC).',
      cats: {
        geopolimero: 'Geopolímero / álcali-ativado',
        uhpc: 'UHPC',
        scm: 'SCM (cinza, escória, sílica)',
        reciclado: 'Agregado reciclado',
        opc: 'Cimento Portland (referência)',
        ligantes: 'Ligantes alternativos',
        biobase: 'Bio-base',
        concreto_armado: 'Concreto armado (inclui aço)'
      },
      catsDesc: {
        geopolimero: 'Ligante 100% álcali-ativado — sem cimento Portland; um precursor (cinza volante, escória etc.) reage com um ativador alcalino para formar toda a matriz.',
        uhpc: 'Concreto de ultra-alto desempenho — matriz muito densa, baixa relação água/ligante, fibras e agregados finos selecionados.',
        scm: 'Cimento Portland a que o próprio estudo junta, no traço, cinza volante, escória, sílica ativa ou outra adição — o ligante principal continua a ser o cimento.',
        reciclado: 'Concreto convencional com agregado graúdo e/ou miúdo substituído, total ou parcialmente, por material reciclado (ex. resíduo de construção e demolição).',
        opc: 'Concreto feito com um cimento comercial tal como é vendido (CP I a CP V, CEM I a CEM V, ASTM, PLC…), mesmo que seja composto — a referência-base de comparação. Toque para ver as subfamílias por tipo de cimento.',
        ligantes: 'Ligantes não convencionais que não se encaixam nas outras famílias (ex. cimentos à base de enxofre, magnésio ou sulfoaluminato).',
        biobase: 'Materiais com componente de origem biológica/vegetal como parte estrutural relevante (ex. fibra natural, biochar).',
        concreto_armado: 'Elemento de concreto armado — o valor inclui a contribuição do aço de reforço, não só do concreto.'
      },
      tooltipCi: 'ci',
      mapaTitle: "De onde vêm os artigos incluídos",
      mapaP: "País do autor de correspondência de cada artigo aceite na revisão (Web of Science, BDTD, Crossref ou a própria primeira página do PDF). Quanto mais escuro, mais artigos. Passe o cursor sobre um país para ver o número.",
      univLabel: "Universo",
      univTodos: "Todos os artigos aceites",
      univMeta: "Só os estudos da metanálise",
      mapaAria: "Mapa-múndi com o número de artigos por país do autor de correspondência",
      mapaLegenda: "Artigos por país",
      mapaTipN: "{n} artigos",
      mapaTipMeta: "{n} com par fck × CO₂ no painel",
      mapaResumo: "{n} artigos de {p} países.",
      mapaErro: "Não foi possível carregar os dados do mapa.",
      mapaVerTodos: "Mostrar os {n} países",
      mapaVerMenos: "Mostrar só os 15 primeiros",
      redeTitle: "Linha temporal e citações entre os artigos",
      redeP: "Cada ponto é um artigo, colocado no ano de publicação. Cada linha liga um artigo a outro artigo desta mesma revisão que ele cita na sua lista de referências (fonte: Crossref). Passe o cursor sobre um ponto para destacar quem ele cita e quem o cita; clique para fixar o cartão (pode fixar vários e desfixá-los no ×).",
      redeAria: "Linha temporal dos artigos incluídos com as ligações de citação entre eles",
      redeTipCita: "cita {n} desta revisão",
      redeTipCitado: "citado por {n}",
      redeTipSemRefs: "Sem lista de referências no Crossref (ex.: teses).",
      redeTipExt: "Fontes de dados citadas:",
      redeResumo: "{n} artigos e {l} ligações de citação. {s} artigos não têm lista de referências no Crossref (sobretudo teses e dissertações) e por isso não podem mostrar quem citam.",
      redeLegMeta: "com par no painel",
      redeLegOutro: "sem par no painel",
      redeLegLig: "cita",
      redePinFechar: "Desfixar",
      unitChartTitle: 'Unidades de CO₂ relatadas',
      unitChartP: 'Como cada estudo reporta a pegada de carbono — nem sempre em kg CO₂-eq por m³. "Nativo" é o valor já publicado assim pelo autor; "convertido por nós" é calculado a partir de outra grandeza que o próprio artigo imprime (ex. um total dividido pelo volume do elemento). As barras cinzentas são unidades que não se deixam converter em kg CO₂-eq/m³ sem assumir um dado que o artigo não imprime (massa volúmica, volume, traço); foram relidas na íntegra e ficam fora da metanálise. A barra tracejada reúne os valores já em kg/m³ que foram excluídos — clique nela para ver cada linha e o motivo.',
      unitChartKindNativo: 'kg CO₂-eq/m³ — nativo (publicado assim)',
      unitChartKindDerivado: 'kg CO₂-eq/m³ — convertido por nós',
      unitChartKindPendente: 'não convertível sem assumir dados (fora da metanálise)',
      unitChartKindExcluido: 'em kg/m³, mas excluído da análise',
      unitExcluidoBar: 'kg CO₂-eq/m³ — excluído (valor incoerente ou incompleto)',
      unitExcluidoHint: 'Clique para ver cada linha excluída e o motivo',
      unitExcluidoCols: ['Estudo', 'Mistura', 'fck (MPa)', 'CO₂ registado', 'Motivo da exclusão'],
      unitCats: {
        m2: 'por m² de área construída',
        tonelada: 'por tonelada de material',
        kg: 'por kg de insumo',
        elemento: 'por elemento estrutural inteiro',
        metro_linear: 'por metro linear',
        ja_mpa: 'índice já normalizado por MPa',
        especime: 'por corpo de prova/espécime',
        energia: 'por MJ de energia armazenada',
        sem_referencia: 'sem unidade de referência impressa',
        outro: 'outro / não classificado'
      },
      a4Label: 'TRANSPORTE ATÉ A OBRA (A4)',
      a4Title: 'Quanto pesa o transporte do concreto no ci?',
      a4P: 'A maioria dos estudos para a fronteira no portão da fábrica (A1–A3) e não conta o transporte do concreto até a obra (A4). Escolha o volume total de concreto da obra, a distância, o veículo e o fator de emissão: o volume é dividido em viagens de caminhão (a última pode ir parcial), o A4 de todas as viagens é somado ao CO₂ dos pares em que o estudo comprovadamente não o inclui, e o modelo é reajustado. A superfície mostra o resultado para todos os volumes e distâncias; arraste para girar.',
      a4VolLabel: 'volume total de concreto da obra',
      a4DistLabel: 'distância central → obra',
      a4ModoLabel: 'veículo (SIDAC)',
      a4FacLabel: 'fator de emissão',
      a4Prov: 'incluir os pares em que a exclusão do A4 é só provável',
      a4Volta: 'contar também a volta do caminhão vazio (mesmo fator por km)',
      a4Modo_betoneira: 'Betoneira',
      a4Modo_truck_3e: 'Truck 3 eixos',
      a4Modo_carreta_4e: 'Carreta 4 eixos',
      a4Modo_carreta_5e: 'Carreta 5 eixos',
      a4KpiViagens: 'viagens · m³ por viagem',
      a4KpiTotal: 'A4 total da obra, t CO₂-eq',
      a4KpiA4m3: 'A4 por m³ da obra, kg CO₂-eq/m³',
      a4KpiCiVivo: 'ci mediano ao vivo: sem → com A4',
      a4KpiMu: 'modelo: ci com A4 [IC 95%]',
      a4KpiDif: 'modelo: diferença face a sem A4',
      a4ZLabel: 'eixo vertical',
      a4Z_ci: 'ci do modelo',
      a4Z_total: 'A4 total da obra',
      a4EixoVol: 'volume da obra (m³)',
      a4EixoDist: 'distância (km)',
      a4EixoZci: 'ci do modelo',
      a4EixoZtotal: 'A4 total (t CO₂-eq)',
      a4Carregando: 'carregando o gráfico 3D…',
      a4SemWebgl: 'este navegador não mostra o gráfico 3D (WebGL); os números acima continuam válidos.',
      a4SemModelo: 'sem estimativa do modelo para esta combinação',
      a4Nota: 'Fatores SIDAC por t·km: betoneira 0,10, truck e carreta de 4 eixos 0,07, carreta de 5 eixos 0,06 kg CO₂-eq; o SIDAC não inclui a volta, que é opcional acima. Carga por viagem = capacidade do veículo no SIDAC a 2.400 kg/m³ ({cargas} m³); cada viagem emite como se fosse cheia, por isso um volume que não fecha um número inteiro de viagens paga a última inteira. Massa específica de cada par lida do artigo ou, se não declarada, 2.400 kg/m³. Os números ao vivo seguem os filtros do topo; o modelo é sempre o do estrato principal, CO₂ sem desconto e todos os ligantes ({k} pares, {estudos} estudos; sem A4: {ref}), com um ajuste para cada quilômetro equivalente de betoneira ×1 (0 a {emax}), interpolado entre quilômetros inteiros. Fatores ×1,5 e ×2,5 cobrem os fatores maiores usados na literatura (ecoinvent, NREL).',
    },

    EN: {
      kicker: 'RESEARCH · LIVE DASHBOARD',
      title: 'Carbon footprint × strength: the dissertation meta-analysis',
      lead: 'This dashboard tracks, in real time, the data extraction behind the systematic literature review under my dissertation — comparing compressive strength and carbon footprint across low-carbon, recycled-aggregate and ultra-high-performance (UHPC) concretes. The numbers change as each article gets read.',
      navBack: '← kielima.com',
      navDb: 'Database',
      navPrisma: 'PRISMA flow',
      kpiFunilLabel: 'articles accepted (passed all 4 stages)',
      kpiQualidadeLabel: 'of which higher quality (≥ 4.0)',
      kpiParesLabel: 'strength × CO₂ pairs extracted',
      kpiVidaLabel: 'with declared design service life',
      kpiReleituraLabel: 'studies with a pair in the meta-analysis',
      kpiCompletoLabel: 'of accepted articles with strength and CO₂ already extracted',
      funnelLabel: 'SCREENING',
      funnelTitle: 'The screening funnel: from 5,093 records to 466 articles',
      funnelP: "The systematic review runs through four stages before an article enters the meta-analysis: metadata, full-PDF reading, the material's geographic restriction, and finally methodological quality. Each bar shows how many articles survive each stage, starting from the full pool of records collected in the searches.",
      funnelStages: {
        universo: 'Full database (searches + duplicates removed)',
        e1: 'Stage 1 — metadata (year, document type, moldable material, construction application)',
        e2: 'Stage 2 — full-PDF reading (declared compressive strength and CO₂/LCA)',
        e3: 'Stage 3 — material not geographically restricted',
        e4: 'Stage 4 — methodological quality (final result)'
      },
      funnelRevisaoNote: 'Another 58 articles are reviews without their own life-cycle assessment — they do not feed the ci indicator, but stay in the base as a PRISMA citation branch: candidate primary sources discovered through the reviews that cite them.',
      funnelToggleHint: 'tap a stage to see the exclusion criteria',
      funnelDbChartTitle: 'Records by database, before duplicate removal',
      qualityCriteriaProposto: 'proposed — not scored yet',
      qualityCriteria: {
        QA: { label: 'Functional unit', desc: 'The functional unit is declared and unambiguous.' },
        QB: { label: 'Analysis method', desc: 'The impact assessment method (LCIA) is named.' },
        QC: { label: 'Data source', desc: 'The inventory database is named.' },
        QD: { label: 'Service life', desc: 'Service life is declared (feeds the functional unit of the ci_t indicator).' },
        QE: { label: 'System boundary', desc: 'What is inside and outside the system is defined (e.g. cradle-to-gate, cradle-to-grave).' },
        QF: { label: 'CO₂↔strength pairing', desc: 'The two numbers of the ci ratio belong to the same mixture, not to different mixtures or scopes.' },
        QG: { label: 'Declared dispersion / confidence interval', desc: 'The article gives a way to compute a confidence interval for that mixture’s ci — only counts dispersion measured by the article itself, never cited from a different study.' }
      },
      funnelDetails: {
        universo: "5,093 records collected in the searches. 2,630 (51.6%) were duplicates, removed before any screening. 1,932 were rejected across the four stages that follow — see the detail in each bar below. 7 never had the full text available (no access). The remaining 528 — 470 eligible + 58 reviews without their own LCA — all reach Stage 4.",
        e1: 'Of the 2,463 records screened on metadata (year, document type, moldable material, construction application), 2,191 were accepted. The 272 excluded failed on: construction application (190), non-moldable material (71), document type (9), publication year (1) — a record can fail more than one criterion.',
        e2: 'Of the 2,185 articles fully read as PDF, 542 were accepted. Of the 1,643 excluded: 1,303 did not report their own compressive strength paired with their own CO₂, 442 did not report CO₂/LCA with an absolute result — some fail both criteria.',
        e3: "Of the 538 articles assessed for the material's geographic restriction, 524 were accepted; 14 were excluded because the main material is geographically restricted (e.g. a regionally concentrated production by-product).",
        e4: "Of the 524 articles assessed in Stage 4 (a 7-item checklist, 0 to 7 points): 362 form the main result (score ≥ 4.0), 104 enter only the sensitivity analysis (score < 4.0), and 58 are reviews without their own life-cycle assessment — they don't score toward the ci indicator, but feed the PRISMA citation branch (primary sources discovered through those reviews)."
      },
      tierLabel: 'QUALITY STRATIFICATION',
      tierTitle: 'Main result × sensitivity analysis',
      tierP: "Stage 4 scores the quality of every accepted article (0-7, seven items). The top two-thirds by score form the meta-analysis's main result; the bottom third stays accepted, but only feeds the sensitivity analysis. Toggle each group in the sticky bar at the top («Quality») to compare.",
      tierPrincipal: 'Top two-thirds by quality (score ≥ 4.0)',
      tierSensibilidade: 'Bottom third — sensitivity only (score < 4.0)',
      tierBarLabel: 'QUALITY',
      tierPrincipalCurto: 'Higher quality (≥ 4.0)',
      tierSensCurto: 'Weakest third (< 4.0)',
      baseLabel: 'BINDER BASE',
      baseTodos: 'All materials',
      basePortland: 'Portland cement only',
      co2Label: 'CO₂ OF THE ARTICLES',
      co2Sem: 'Without credits',
      co2Com: 'With credits',
      co2Note: 'Some articles subtract from the concrete CO₂ credits that are not part of production: avoided burden (cement, aggregate or landfill that no longer happen), carbonation over the service life, stored biogenic carbon, or end-of-life recycling (module D). "Without credits" shows the gross CO₂ of each mix; "With credits" applies the credits each article itself declares (the number next to it counts the mixes that change). When an article only publishes the value with credits, that mix is left out of «Without credits» and only appears in «With credits».',
      baseNote: 'Filters the whole page by the binder of each mix. "Portland cement" covers blended cements, partial cement replacement by supplementary materials (fly ash, slag, calcined clay, silica fume), UHPC, reinforced concrete and recycled-aggregate concrete. Left out are mixes without Portland clinker as the main binder: geopolymers and alkali-activated binders, calcium sulfoaluminate, magnesium cements, gypsum composites and timber. The funnel counts articles, not mixes, and does not change with the filter; the same holds for the units chart.',
      scatterTitle: 'Strength × carbon footprint',
      scatterP: '{N} comparable per-m³ pairs — mixes/formulations whose absolute CO₂ value and compressive strength are published by the article itself, in the same table. Whole-structure totals (a building, a bridge) are left out, since they are not the same unit of analysis.',
      scatterXLabel: 'compressive strength (MPa)',
      scatterYLabel: 'CO₂ (kg/m³)',
      forestTitle: 'ci by material family',
      forestP: 'ci = CO₂ ÷ strength, in kg CO₂-eq per m³·MPa — the lower, the more efficient the material per unit of strength delivered. Point against point in the chart above.',
      forestToggleHint: 'tap a family to see the studies behind it',
      forestTitleCit: 'ci_t by material family',
      forestPCit: 'ci_t = ci ÷ service life, in kg CO₂-eq per m³·MPa·year — the lower, the less carbon per unit of strength and per year of service. Every pair has a ci_t: the service life is assumed by us when the article does not state it ({n} of {total} pairs in this filter).',
      forestP_cit: 'Service life by hierarchy: stated by the study, otherwise cited by it, otherwise the design life of the standard for the application (EN 1990, NBR 15575) and, with no identifiable application, 50 years.',
      forestP_citf: 'Sensitivity: mean service life of the family (values coming from the studies, one vote per study).',
      forestP_citm: 'Sensitivity: mean service life of the family using only values computed by the studies themselves (durability model or test).',
      forestP_citn: 'Sensitivity: mean service life of the family using only standard-based values (stated or cited from a standard and, otherwise, the standard for the application).',
      forestMetricCi: 'ci',
      forestMetricCit: 'ci_t (hierarchy)',
      forestMetric_citf: 'ci_t · family mean',
      forestMetric_citm: 'ci_t · family, models only',
      forestMetric_citn: 'ci_t · family, standards only',
      forestAnos: 'yr',
      forestLegModelo: 'multilevel model estimate with 95% CI',
      forestLegMediana: 'median of the pairs',
      forestLegIP: '95% prediction interval (all materials)',
      forestModeloNota: 'The diamond is the weighted mean of the multilevel model (rma.mv, REML, R package metafor; studies and mixes as random effects), refitted for the chosen filters; the bar is its 95% confidence interval. The open circle is the median of the pairs and the open square their simple (unweighted) mean; switch them on and off in the legend. Model of {data}.',
      forestSemModelo: 'no model estimate for this family under this filter (too few studies)',
      forestTipMediana: 'median',
      forestTipIP: '95% prediction interval',
      forestLegMedia: 'simple mean of the pairs',
      forestTipMedia: 'simple mean',
      forestMarcasAria: 'Markers shown in the forest plot',
      forestOverall: 'ALL MATERIALS',
      forestSemLabel: 'study with no citation available',
      subfamLang: 'en',
      subfamInfoLabel: 'What is this subfamily (reference standard)',
      baseInfoLabel: 'What each binder-base option includes',
      co2InfoLabel: 'What CO₂ without and with credits means',
      noteTitle: 'About the indicator',
      noteP: "This meta-analysis's official outcome is ci_t = ci ÷ design service life (kg CO₂-eq per m³·MPa·year). Service life is an assumption stated by the article itself in only 118 of the 468 articles (25%), so the dashboard shows the ci indicator, which covers every pair; ci_t is estimated separately on the subset with a service life (mean 0.163 kg CO₂-eq per m³·MPa·year, 91 studies). Methodology from Damineli et al. (2010). A multilevel (REML) random-effects model treats each formulation as its own observation, nested within its source study.",
      footerCite: "Part of a master's dissertation in Urban Infrastructure Systems (PUC-Campinas), on the Life Cycle Assessment of ultra-high-performance concrete (UHPC).",
      cats: {
        geopolimero: 'Geopolymer / alkali-activated',
        uhpc: 'UHPC',
        scm: 'SCM (fly ash, slag, silica fume)',
        reciclado: 'Recycled aggregate',
        opc: 'Portland cement (reference)',
        ligantes: 'Alternative binders',
        biobase: 'Bio-based',
        concreto_armado: 'Reinforced concrete (includes steel)'
      },
      catsDesc: {
        geopolimero: '100% alkali-activated binder — no Portland cement; a precursor (fly ash, slag, etc.) reacts with an alkaline activator to form the entire matrix.',
        uhpc: 'Ultra-high-performance concrete — very dense matrix, low water/binder ratio, fibers and selected fine aggregates.',
        scm: 'Portland cement to which the study itself adds fly ash, slag, silica fume or another addition in the mix — the main binder is still cement.',
        reciclado: 'Conventional concrete with coarse and/or fine aggregate fully or partially replaced by recycled material (e.g. construction and demolition waste).',
        opc: 'Concrete made with a commercial cement as sold (CP I to CP V, CEM I to CEM V, ASTM, PLC…), even if blended — the baseline for comparison. Tap to see the subfamilies by cement type.',
        ligantes: "Non-conventional binders that don't fit the other families (e.g. sulfur, magnesium or sulfoaluminate-based cements).",
        biobase: 'Materials with a biological/plant-based component as a relevant structural part (e.g. natural fiber, biochar).',
        concreto_armado: 'Reinforced concrete element — the value includes the contribution of reinforcing steel, not just the concrete.'
      },
      tooltipCi: 'ci',
      mapaTitle: "Where the included articles come from",
      mapaP: "Country of the corresponding author of each article accepted in the review (Web of Science, BDTD, Crossref or the PDF's own first page). Darker means more articles. Hover over a country to see the count.",
      univLabel: "Universe",
      univTodos: "All accepted articles",
      univMeta: "Meta-analysis studies only",
      mapaAria: "World map with the number of articles per country of the corresponding author",
      mapaLegenda: "Articles per country",
      mapaTipN: "{n} articles",
      mapaTipMeta: "{n} with an fck × CO₂ pair in the panel",
      mapaResumo: "{n} articles from {p} countries.",
      mapaErro: "Could not load the map data.",
      mapaVerTodos: "Show all {n} countries",
      mapaVerMenos: "Show only the top 15",
      redeTitle: "Timeline and citations between the articles",
      redeP: "Each dot is an article, placed in its publication year. Each line links an article to another article of this same review that it cites in its reference list (source: Crossref). Hover over a dot to highlight what it cites and who cites it; click to pin its card (you can pin several and unpin them with ×).",
      redeAria: "Timeline of the included articles with the citation links between them",
      redeTipCita: "cites {n} in this review",
      redeTipCitado: "cited by {n}",
      redeTipSemRefs: "No reference list in Crossref (e.g. theses).",
      redeTipExt: "Data sources cited:",
      redeResumo: "{n} articles and {l} citation links. {s} articles have no reference list in Crossref (mostly theses and dissertations), so they cannot show what they cite.",
      redeLegMeta: "with a pair in the panel",
      redeLegOutro: "without a pair in the panel",
      redeLegLig: "cites",
      redePinFechar: "Unpin",
      unitChartTitle: 'Reported CO₂ units',
      unitChartP: "How each study reports its carbon footprint — not always in kg CO₂-eq per m³. \"Native\" is the value as the author already published it; \"converted by us\" is computed from a different quantity the article itself prints (e.g. a total divided by the element's volume). The grey bars are units that cannot be turned into kg CO₂-eq/m³ without assuming a figure the article does not print (density, volume, mix design); they were reread in full and stay outside the meta-analysis. The hatched bar gathers values already in kg/m³ that were excluded — click it to see each row and the reason.",
      unitChartKindNativo: 'kg CO₂-eq/m³ — native (published as such)',
      unitChartKindDerivado: 'kg CO₂-eq/m³ — converted by us',
      unitChartKindPendente: 'not convertible without assuming data (outside the meta-analysis)',
      unitChartKindExcluido: 'in kg/m³, but excluded from the analysis',
      unitExcluidoBar: 'kg CO₂-eq/m³ — excluded (inconsistent or incomplete value)',
      unitExcluidoHint: 'Click to see each excluded row and the reason',
      unitExcluidoCols: ['Study', 'Mix', 'fck (MPa)', 'Recorded CO₂', 'Reason for exclusion'],
      unitCats: {
        m2: 'per m² of built area',
        tonelada: 'per tonne of material',
        kg: 'per kg of ingredient',
        elemento: 'per whole structural element',
        metro_linear: 'per linear meter',
        ja_mpa: 'index already normalized by MPa',
        especime: 'per test specimen',
        energia: 'per MJ of stored energy',
        sem_referencia: 'no reference unit printed',
        outro: 'other / unclassified'
      },
      a4Label: 'TRANSPORT TO SITE (A4)',
      a4Title: 'How much does concrete transport weigh on ci?',
      a4P: 'Most studies stop at the factory gate (A1–A3) and leave out the transport of concrete to site (A4). Pick the total concrete volume of the job, the distance, the vehicle and the emission factor: the volume is split into truck trips (the last one may be partial), the A4 of all trips is added to the CO₂ of the pairs whose study demonstrably leaves it out, and the model is refitted. The surface shows the result for every volume and distance; drag to rotate.',
      a4VolLabel: 'total concrete volume of the job',
      a4DistLabel: 'distance plant → site',
      a4ModoLabel: 'vehicle (SIDAC)',
      a4FacLabel: 'emission factor',
      a4Prov: 'include the pairs where A4 is only probably excluded',
      a4Volta: 'also count the empty return trip (same factor per km)',
      a4Modo_betoneira: 'Truck mixer',
      a4Modo_truck_3e: '3-axle truck',
      a4Modo_carreta_4e: '4-axle trailer',
      a4Modo_carreta_5e: '5-axle trailer',
      a4KpiViagens: 'trips · m³ per trip',
      a4KpiTotal: 'total A4 of the job, t CO₂-eq',
      a4KpiA4m3: 'A4 per m³ of the job, kg CO₂-eq/m³',
      a4KpiCiVivo: 'live median ci: without → with A4',
      a4KpiMu: 'model: ci with A4 [95% CI]',
      a4KpiDif: 'model: change vs. without A4',
      a4ZLabel: 'vertical axis',
      a4Z_ci: 'model ci',
      a4Z_total: 'total A4 of the job',
      a4EixoVol: 'job volume (m³)',
      a4EixoDist: 'distance (km)',
      a4EixoZci: 'model ci',
      a4EixoZtotal: 'total A4 (t CO₂-eq)',
      a4Carregando: 'loading the 3D chart…',
      a4SemWebgl: 'this browser cannot show the 3D chart (WebGL); the numbers above still hold.',
      a4SemModelo: 'no model estimate for this combination',
      a4Nota: 'SIDAC factors per t·km: truck mixer 0.10, 3-axle truck and 4-axle trailer 0.07, 5-axle trailer 0.06 kg CO₂-eq; SIDAC leaves out the return trip, which is optional above. Load per trip = the vehicle capacity in SIDAC at 2,400 kg/m³ ({cargas} m³); every trip emits as if full, so a volume that does not make a whole number of trips pays for the last one in full. Density of each pair read from the paper or, if not stated, 2,400 kg/m³. The live numbers follow the filters at the top; the model is always the main stratum, CO₂ without credits, all binders ({k} pairs, {estudos} studies; without A4: {ref}), with one fit for every truck-mixer-×1-equivalent kilometre (0 to {emax}), interpolated between whole kilometres. The ×1.5 and ×2.5 factors cover the larger factors used in the literature (ecoinvent, NREL).',
    },

    ZH: {
      kicker: '研究 · 实时面板',
      title: '碳足迹 × 强度：论文的荟萃分析',
      lead: '本面板实时展示我硕士论文所依托的系统性文献综述的数据提取进度——比较低碳混凝土、再生骨料混凝土与超高性能混凝土（UHPC）的抗压强度与碳足迹。数字会随着每篇文献的阅读而更新。',
      navBack: '← kielima.com',
      navDb: '数据库',
      navPrisma: 'PRISMA 流程图',
      kpiFunilLabel: '已通过全部4个阶段的入选文献',
      kpiQualidadeLabel: '其中质量较高（≥ 4.0）',
      kpiParesLabel: '已提取的强度×CO₂数据对',
      kpiVidaLabel: '已注明设计使用寿命',
      kpiReleituraLabel: '纳入元分析的有数据对研究',
      kpiCompletoLabel: '已入选文献中强度与CO₂均已提取的比例',
      funnelLabel: '筛选',
      funnelTitle: '筛选漏斗：从5,093条记录到466篇文献',
      funnelP: '系统综述在文献进入荟萃分析之前要经过四个阶段：元数据、通读全文PDF、材料的地域限制，最后是方法学质量。每一条柱状图显示从检索收集到的全部记录出发，有多少文献在每个阶段存活下来。',
      funnelStages: {
        universo: '完整数据库（检索结果，已去重）',
        e1: '第1阶段——元数据（年份、文献类型、可模塑材料、建筑用途）',
        e2: '第2阶段——通读全文PDF（注明抗压强度与CO₂/生命周期评估）',
        e3: '第3阶段——材料不受地域限制',
        e4: '第4阶段——方法学质量（最终结果）'
      },
      funnelRevisaoNote: '另有58篇文献属于没有自身生命周期评估的综述——不计入ci指标，但仍保留在数据库中，作为PRISMA引文分支：这些综述所引用的原始研究是潜在的候选文献。',
      funnelToggleHint: '点击每个阶段查看排除标准',
      funnelDbChartTitle: '去重之前，各数据库的记录数',
      qualityCriteriaProposto: '拟议中——尚未评分',
      qualityCriteria: {
        QA: { label: '功能单位', desc: '功能单位已明确声明，且没有歧义。' },
        QB: { label: '分析方法', desc: '已注明所用的影响评估方法（LCIA）。' },
        QC: { label: '数据来源', desc: '已注明所用的清单数据库。' },
        QD: { label: '使用寿命', desc: '已声明使用寿命（构成ci_t指标功能单位的一部分）。' },
        QE: { label: '系统边界', desc: '已明确系统的边界范围（例如摇篮到大门、摇篮到坟墓）。' },
        QF: { label: 'CO₂与强度的配对', desc: 'ci比值中的两个数值属于同一配方，而非不同配方或不同口径拼凑而成。' },
        QG: { label: '已声明的离散程度/置信区间', desc: '文章提供了计算该配方ci置信区间所需的信息——只计入文章本身测量得到的离散程度，不计入引用自其他研究的数值。' }
      },
      funnelDetails: {
        universo: '检索共收集5,093条记录。其中2,630条（51.6%）为重复记录，在任何筛选之前已被移除。1,932条在随后四个阶段中被剔除——详见下方各阶段柱状图。7条从未能获取全文（无法访问）。剩余528条——470篇入选文献+58篇无自身生命周期评估的综述——全部进入第4阶段。',
        e1: '在按元数据（年份、文献类型、可模塑材料、建筑用途）筛选的2,463条记录中，2,191条被接受。被排除的272条中：190条因不属于建筑用途，71条因材料不可模塑，9条因文献类型，1条因发表年份——同一记录可能同时不符合多项标准。',
        e2: '在通读全文PDF的2,185篇文献中，542篇被接受。被排除的1,643篇中：1,303篇未报告可与自身CO₂配对的自身抗压强度，442篇未报告有绝对数值的CO₂/生命周期评估结果——部分文献两项标准都未满足。',
        e3: '在评估材料地域限制的538篇文献中，524篇被接受；14篇因主要材料受地域限制（例如某地区高度集中的生产副产品）而被排除。',
        e4: '在第4阶段（7项清单，0至7分）评估的524篇文献中：362篇构成主要结果（得分≥4.0），104篇仅用于敏感性分析（得分<4.0），58篇是没有自身生命周期评估的综述——不计入ci指标得分，但作为PRISMA引文分支的来源（这些综述引用的原始研究）。'
      },
      tierLabel: '质量分层',
      tierTitle: '主要结果 × 敏感性分析',
      tierP: '第4阶段为每篇入选文献的质量打分（0-7分，七个项目）。得分最高的三分之二构成荟萃分析的主要结果；得分最低的三分之一仍属入选文献，但只用于敏感性分析。在顶部固定栏（「质量」）中切换各组即可对比。',
      tierPrincipal: '质量最优三分之二（得分 ≥ 4.0）',
      tierSensibilidade: '质量最弱三分之一 —— 仅用于敏感性分析（得分 < 4.0）',
      tierBarLabel: '质量',
      tierPrincipalCurto: '质量较优（≥ 4.0）',
      tierSensCurto: '最弱三分之一（< 4.0）',
      baseLabel: '胶凝材料基础',
      baseTodos: '全部材料',
      basePortland: '仅硅酸盐水泥',
      co2Label: '文章中的CO₂',
      co2Sem: '不扣减',
      co2Com: '扣减',
      co2Note: '部分文章会从混凝土的CO₂中扣除并非来自生产的抵扣项：避免的负担（不再需要的水泥、骨料或填埋）、使用期碳化、储存的生物碳或寿命末期回收（模块D）。“不扣减”显示每个配合比的总CO₂；“扣减”应用文章自身声明的抵扣（旁边的数字为会改变的配合比数量）。若文章只公布扣减后的数值，该配合比在“不扣减”情景中不显示，只在“扣减”情景中出现。',
      baseNote: '按每个配合比的胶凝材料筛选整个页面。"硅酸盐水泥"包括复合水泥、以掺合料（粉煤灰、矿渣、煅烧黏土、硅灰）部分替代水泥、UHPC、钢筋混凝土和再生骨料混凝土。不包括不以硅酸盐熟料为主要胶凝材料的配合比：地聚合物和碱激发胶凝材料、硫铝酸盐水泥、镁质水泥、石膏复合材料和木材。筛选漏斗统计的是文献而非配合比，不随筛选变化；单位图也是如此。',
      scatterTitle: '强度 × 碳足迹',
      scatterP: '{N} 对可比的每立方米数据——配合比/配方，其CO₂绝对值与抗压强度由文章本身在同一表格中公布。整体结构（建筑、桥梁）的总量不计入，因为它们的分析单位不同。',
      scatterXLabel: '抗压强度（MPa）',
      scatterYLabel: 'CO₂（kg/m³）',
      forestTitle: '各材料类别的ci指标',
      forestP: 'ci = CO₂ ÷ 强度，单位为每 m³·MPa 的 kg CO₂ 当量——数值越低，材料每单位强度的效率越高。与上方图表逐点对应。',
      forestToggleHint: '点击某个类别，查看构成该类别的研究',
      forestTitleCit: '各材料类别的ci_t指标',
      forestPCit: 'ci_t = ci ÷ 使用年限，单位为每 m³·MPa·年的 kg CO₂ 当量——数值越低，每单位强度、每年的碳越少。所有数据对都有 ci_t：文献未声明使用年限时由我们假定（此筛选下 {total} 个数据对中的 {n} 个）。',
      forestP_cit: '按层级确定使用年限：研究自身声明，其次研究引用，其次按应用场景取标准的设计使用年限（EN 1990、NBR 15575），无法确定应用时取50年。',
      forestP_citf: '敏感性分析：该类别的平均使用年限（取自各研究，每项研究一票）。',
      forestP_citm: '敏感性分析：该类别仅用研究自身计算（耐久性模型或试验）得到的平均使用年限。',
      forestP_citn: '敏感性分析：该类别仅用基于标准的平均使用年限（声明或引用的标准值，否则按应用场景取标准值）。',
      forestMetricCi: 'ci',
      forestMetricCit: 'ci_t（层级）',
      forestMetric_citf: 'ci_t · 类别平均',
      forestMetric_citm: 'ci_t · 类别，仅模型',
      forestMetric_citn: 'ci_t · 类别，仅标准',
      forestAnos: '年',
      forestLegModelo: '多层模型估计值及95%置信区间',
      forestLegMediana: '数据对的中位数',
      forestLegIP: '95%预测区间（所有材料）',
      forestModeloNota: '菱形为多层模型的加权均值（rma.mv，REML，R语言metafor包；研究和配合比作为随机效应），按所选筛选条件重新拟合；横线为其95%置信区间。空心圆为数据对的中位数，空心方块为其简单（不加权）平均值；可在图例中开启或关闭。模型日期：{data}。',
      forestSemModelo: '此筛选下该类别无模型估计值（研究太少）',
      forestTipMediana: '中位数',
      forestTipIP: '95%预测区间',
      forestLegMedia: '数据对的简单平均值',
      forestTipMedia: '简单平均值',
      forestMarcasAria: '森林图中显示的标记',
      forestOverall: '所有材料',
      forestSemLabel: '无引用信息的研究',
      subfamLang: 'zh',
      subfamInfoLabel: '该子类说明（参考标准）',
      baseInfoLabel: '胶凝材料基础各选项包含的内容',
      co2InfoLabel: '不含与含抵扣的CO₂是什么意思',
      noteTitle: '关于该指标',
      noteP: '本荟萃分析的官方结果指标是 ci_t = ci ÷ 设计使用寿命（每 m³·MPa·年的 kg CO₂ 当量）。466篇文献中只有118篇（25%）将使用寿命作为自身假设明确给出，因此面板显示覆盖全部数据对的 ci 指标；ci_t 在有使用寿命的子集中单独估计（均值 0.163 kg CO₂ 当量/(m³·MPa·年)，91 项研究）。方法源自 Damineli 等（2010）。多层级（REML）随机效应模型将每个配方视为独立观测值，嵌套于其来源研究之下。',
      footerCite: '硕士论文（PUC-Campinas，城市基础设施系统专业）的一部分，研究超高性能混凝土（UHPC）的生命周期评估。',
      cats: {
        geopolimero: '地聚合物/碱激发',
        uhpc: '超高性能混凝土（UHPC）',
        scm: '矿物掺合料（粉煤灰/矿渣/硅灰）',
        reciclado: '再生骨料',
        opc: '硅酸盐水泥（对照）',
        ligantes: '替代胶凝材料',
        biobase: '生物基材料',
        concreto_armado: '钢筋混凝土（含钢材）'
      },
      catsDesc: {
        geopolimero: '100%碱激发胶凝材料——不含硅酸盐水泥；前驱体（粉煤灰、矿渣等）与碱性激发剂反应，形成全部基体。',
        uhpc: '超高性能混凝土——基体致密、水胶比低，含纤维和精选细骨料。',
        scm: '研究本身在配合比中向硅酸盐水泥加入粉煤灰、矿渣、硅灰或其他掺合料——主要胶凝材料仍是水泥。',
        reciclado: '常规混凝土，粗骨料和/或细骨料部分或全部替换为再生材料（如建筑废料）。',
        opc: '使用市售水泥（CP I至CP V、CEM I至CEM V、ASTM、石灰石水泥等）配制的混凝土，即使是复合水泥——作为比较基准。点击查看按水泥类型划分的子类。',
        ligantes: '不属于其他类别的非常规胶凝材料（如硫基、镁基或硫铝酸盐基水泥）。',
        biobase: '含有生物/植物来源成分作为重要结构部分的材料（如天然纤维、生物炭）。',
        concreto_armado: '钢筋混凝土构件——数值包含钢筋的贡献，不仅是混凝土本身。'
      },
      tooltipCi: 'ci',
      mapaTitle: "纳入文献的来源国家",
      mapaP: "每篇纳入综述的文献的通讯作者所在国家（来源：Web of Science、BDTD、Crossref或PDF首页）。颜色越深，文献越多。将鼠标悬停在国家上可查看数量。",
      univLabel: "范围",
      univTodos: "所有纳入文献",
      univMeta: "仅荟萃分析研究",
      mapaAria: "按通讯作者国家统计文献数量的世界地图",
      mapaLegenda: "各国文献数",
      mapaTipN: "{n}篇文献",
      mapaTipMeta: "其中{n}篇在面板中有fck × CO₂数据对",
      mapaResumo: "来自{p}个国家的{n}篇文献。",
      mapaErro: "无法加载地图数据。",
      mapaVerTodos: "显示全部{n}个国家",
      mapaVerMenos: "仅显示前15个",
      redeTitle: "时间线与文献间的引用关系",
      redeP: "每个点代表一篇文献，按发表年份排列。每条线连接一篇文献与其参考文献中引用的本综述内另一篇文献（来源：Crossref）。将鼠标悬停在点上可突出显示其引用和被引用关系；点击可固定卡片（可同时固定多张，点击 × 取消固定）。",
      redeAria: "纳入文献的时间线及其相互引用关系",
      redeTipCita: "引用本综述中{n}篇",
      redeTipCitado: "被引用{n}次",
      redeTipSemRefs: "Crossref中无参考文献列表（如学位论文）。",
      redeTipExt: "所引用的数据来源：",
      redeResumo: "{n}篇文献，{l}条引用关系。{s}篇文献在Crossref中没有参考文献列表（主要是学位论文），因此无法显示其引用。",
      redeLegMeta: "面板中有数据对",
      redeLegOutro: "面板中无数据对",
      redeLegLig: "引用",
      redePinFechar: "取消固定",
      unitChartTitle: '报告的CO₂单位',
      unitChartP: '每项研究报告碳足迹的方式并不总是每立方米kg CO₂当量。"原始"指作者本身就是这样公布的数值；"我们换算的"是根据文章本身给出的另一个量计算得出（例如总量除以构件体积）。灰色各栏是不假设文章未给出的数据（密度、体积、配合比）就无法换算为每立方米kg CO₂当量的单位；均已全文重读，不纳入荟萃分析。斜纹栏汇总了已为kg/m³但被排除的数值——点击即可查看每一条记录及原因。',
      unitChartKindNativo: 'kg CO₂-eq/m³ —— 原始（本就这样公布）',
      unitChartKindDerivado: 'kg CO₂-eq/m³ —— 我们换算的',
      unitChartKindPendente: '不假设数据就无法换算（不纳入荟萃分析）',
      unitChartKindExcluido: '单位为kg/m³，但已排除在分析之外',
      unitExcluidoBar: 'kg CO₂-eq/m³ —— 已排除（数值不一致或不完整）',
      unitExcluidoHint: '点击查看每一条被排除的记录及原因',
      unitExcluidoCols: ['研究', '配合比', 'fck (MPa)', '记录的CO₂', '排除原因'],
      unitCats: {
        m2: '每平方米建筑面积',
        tonelada: '每吨材料',
        kg: '每千克原料',
        elemento: '每个完整结构构件',
        metro_linear: '每延米',
        ja_mpa: '已按MPa归一化的指标',
        especime: '每个试件/试样',
        energia: '每兆焦储存能量',
        sem_referencia: '未给出参考单位',
        outro: '其他/未分类'
      },
      a4Label: '运至工地 (A4)',
      a4Title: '混凝土运输对ci的影响有多大？',
      a4P: '大多数研究的系统边界止于工厂大门（A1–A3），不计混凝土运至工地的运输（A4）。请选择工程的混凝土总方量、距离、车辆和排放因子：总方量按卡车趟数拆分（最后一趟可不满载），所有趟次的A4加到确实未计A4的研究数据对的CO₂上，并重新拟合模型。曲面显示所有方量与距离下的结果；拖动可旋转。',
      a4VolLabel: '工程混凝土总方量',
      a4DistLabel: '搅拌站 → 工地距离',
      a4ModoLabel: '车辆（SIDAC）',
      a4FacLabel: '排放因子',
      a4Prov: '包括仅“可能”未计A4的数据对',
      a4Volta: '同时计入空车返程（每公里相同因子）',
      a4Modo_betoneira: '混凝土搅拌车',
      a4Modo_truck_3e: '三轴卡车',
      a4Modo_carreta_4e: '四轴挂车',
      a4Modo_carreta_5e: '五轴挂车',
      a4KpiViagens: '趟数 · 每趟m³',
      a4KpiTotal: '工程A4总量，t CO₂-eq',
      a4KpiA4m3: '工程每m³的A4，kg CO₂-eq/m³',
      a4KpiCiVivo: '实时ci中位数：不含 → 含A4',
      a4KpiMu: '模型：含A4的ci [95% CI]',
      a4KpiDif: '模型：相对不含A4的变化',
      a4ZLabel: '纵轴',
      a4Z_ci: '模型ci',
      a4Z_total: '工程A4总量',
      a4EixoVol: '工程方量（m³）',
      a4EixoDist: '距离（km）',
      a4EixoZci: '模型ci',
      a4EixoZtotal: 'A4总量（t CO₂-eq）',
      a4Carregando: '正在加载3D图…',
      a4SemWebgl: '此浏览器无法显示3D图（WebGL）；上面的数字仍然有效。',
      a4SemModelo: '该组合没有模型估计',
      a4Nota: 'SIDAC每t·km因子：搅拌车0.10，三轴卡车和四轴挂车0.07，五轴挂车0.06 kg CO₂-eq；SIDAC不含返程，上方可选择计入。每趟载量 = SIDAC中车辆额定载重按2,400 kg/m³换算（{cargas} m³）；每趟按满载排放，因此方量凑不成整数趟时，最后一趟按满趟计。各数据对的密度取自论文，未说明时取2,400 kg/m³。实时数字随顶部筛选变化；模型始终为主层、不含抵扣的CO₂、全部胶凝材料（{k}个数据对，{estudos}项研究；不含A4：{ref}），按搅拌车×1等效公里每公里单独拟合一次（0至{emax}），整数公里之间线性插值。×1.5和×2.5覆盖文献中更大的因子（ecoinvent、NREL）。',
    }
  };

  /* ---------------------------------------------------------- utilidades */

  function median(arr) {
    var s = arr.slice().sort(function (a, b) { return a - b; });
    var n = s.length;
    if (!n) return null;
    var mid = Math.floor(n / 2);
    return n % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
  }

  function mean(arr) {
    if (!arr.length) return null;
    var t = 0;
    arr.forEach(function (v) { t += v; });
    return t / arr.length;
  }

  /* Marcas do forest que se podem ligar e desligar na legenda (Kiê,
     2026-10-17): a mediana dos pares (ligada por omissão) e a média simples
     dos pares (desligada). Só escondem a marca secundária: numa linha sem
     estimativa do modelo a mediana é a própria estimativa e fica sempre. */
  var MARCAS_KEY = 'kl-meta-forest-marcas';
  var forestMarcas = { mediana: true, media: false };
  try {
    var savedM = JSON.parse(window.localStorage.getItem(MARCAS_KEY) || 'null');
    if (savedM && typeof savedM === 'object') {
      if (typeof savedM.mediana === 'boolean') forestMarcas.mediana = savedM.mediana;
      if (typeof savedM.media === 'boolean') forestMarcas.media = savedM.media;
    }
  } catch (e) {}

  function svgEl(tag, attrs) {
    var el = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (var k in attrs) el.setAttribute(k, attrs[k]);
    return el;
  }

  /* Posiciona um tooltip perto do cursor sem deixá-lo sair da caixa do
     gráfico — os marcos de correção ficam sempre no fim da linha do tempo,
     então sem isto o card abria cortado na borda direita. */
  function escHtml(t) {
    return String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  function positionTooltip(tooltip, wrap, ev) {
    var box = wrap.getBoundingClientRect();
    var relX = ev.clientX - box.left;
    var relY = ev.clientY - box.top;
    var tw = tooltip.offsetWidth || 260;
    var left = relX + 14;
    if (left + tw > box.width) left = Math.max(0, relX - tw - 14);
    tooltip.style.left = left + 'px';
    tooltip.style.top = (relY + 10) + 'px';
  }

  function fmtInt(n, lang) {
    var sep = lang === 'EN' ? ',' : '.';
    var s = String(Math.round(n));
    var out = '';
    for (var i = 0; i < s.length; i++) {
      var fromEnd = s.length - i;
      out += s[i];
      if (fromEnd > 1 && fromEnd % 3 === 1) out += sep;
    }
    return out;
  }

  /* -------------------------------------------------------- gráfico: kpi */

  var KPI_VALUES = {
    funil: 466,
    vida: 118,
    /* Kiê (2026-10-17): o quadrado «64/68 lotes da releitura» (valor à mão de 08/09, nunca actualizado)
       passa a mostrar os estudos com pelo menos um par no painel: 401 em 2026-10-17 (estudos distintos
       em dados_metanalise.csv).
       Snapshot: actualizar com os pares do painel. */
    releitura: 398,
    /* % de artigos Elegível com pelo menos um par fck+CO2 completo em
       dados_fck, sobre o total de artigos Elegível que ainda podem vir a
       ter um (exclui os que, por desenho, nunca terão par próprio -- as
       revisões bibliográficas aceites pela regra da Kie de 2026-09-14,
       cujos dados vêm da extração das fontes secundárias citadas, ainda
       pendente -- ver PROMPT_E2.md no repositório da RSL). Snapshot
       manual em 2026-09-16 (era 74% em 2026-09-14): 598 Elegível ao vivo,
       2 isentas (linhas 3001 e 3163), 467 dos 596 restantes com par
       completo = 78% -- subida reflete a tarefa de 22 lotes de
       preenchimento de lacunas fck/CO2 fechada nesta sessão (PRs #204,
       #206, #207 da RSL, mais as 4 correções pontuais dos PRs #208-#211).
       Snapshot 2026-09-26 (fim dos 14 achados CI_MPA): 537 Elegível, 2
       isentas, 458 dos 535 com par completo = 86%. funil = 535 Elegível que
       passaram as 4 etapas (3001 e 3163, revisões aceites a 2026-09-14,
       ainda sem E3/E4; 2687 e 4931 pontuados a 2026-09-26). vida = artigos Elegível com vida_util_anos em
       dados_fck.
       Atualizar à mão sempre que um lote de extração ou uma promoção
       Inconclusivo→Elegível avançar, mesmo espírito das demais
       KPI_VALUES.
       Snapshot 2026-10-11 (Kiê perguntou porque 86%): o 86% era o de
       26/09 e ficou desactualizado. Ao vivo: 392 dos 521 Elegível têm pelo
       menos um par no painel = 75%; os outros 129 têm fck e CO2 no artigo
       mas sem forma de chegar a kg CO2-eq/m3 sem assumir nada (CO2 por
       tonelada/kg sem massa volúmica, por m2 ou edifício inteiro, CO2 só
       de parte do betão…) -- ver metanalise/DECISOES_METANALISE.md, F13.
       Snapshot 2026-10-11 (releitura dos 129, F14): 3222 ZHANG desdobrada e
       3095 TEFA, 3170 SAMUVEL e 3237 KANAGARAJ ganham pares -> 396 dos 521
       = 76%.
       Snapshot 2026-10-15 (F17/F18): JATIVA e ALBERTI rejeitadas em E2_co2 e
       48 artigos cujo CO2 nao se converte para o betao (edificio/sistema
       sem volume, CO2 parcial ou sem kg) rejeitados em E2_co2 -> 471
       Elegivel; 403 com par no painel = 86%. vida = 119 Elegivel com
       vida_util_anos. 5046 SILVA verificada depois (F18) -> 470 Elegivel,
       vida 118, 403/470 = 86%.
       Snapshot 2026-10-15 (F20): CHOI 4620 e MITOULIS 3691 rejeitados em
       E2_co2 (factor generico ICE, sem volume de betao) -> 468 Elegivel,
       vida 118, 403/468 = 86%.
       Snapshot 2026-10-16 (F26): PUSHKAR 4267 e 4580 rejeitados em E2_co2
       (cimento modelado com «cement mortar, at plant») -> 466 Elegivel,
       vida 118, 401/466 = 86%.
       Snapshot 2026-10-16 (F29): OH 4930 rejeitado em E2_co2 (factor
       generico de EPD) -> 465 Elegivel, vida 117, 400/465 = 86%.
       Snapshot 2026-10-16 (F30): factor generico citado = Aceito; OH 4930
       (259 kg/m3), CHOI 4620 e JATIVA 3069 voltam -> 468 Elegivel, vida 118,
       401/468 = 86%.
       F34 (2026-10-17): 2854 FILHO e 4027 TEH Duplicado, linha 655 (2695 JANG) retirada -> 466 Elegivel
       (362 + 104), 398 estudos com par. */
    completo: 86
  };

  function renderKPIs(lang) {
    /* Kiê (2026-10-11): ao lado dos aceites, os que ficaram depois da análise de
       qualidade (Etapa 4, score ≥ 4,0) -- mesmo número do funil. Desde 2026-10-16
       (Kiê) cada um tem o seu quadrado: são seis indicadores. */
    document.getElementById('kpi-funil').textContent = fmtInt(KPI_VALUES.funil, lang);
    document.getElementById('kpi-qualidade').textContent = fmtInt(FUNNEL[FUNNEL.length - 1].principal, lang);
    document.getElementById('kpi-pares').textContent = fmtInt(currentData().length, lang);
    document.getElementById('kpi-vida').textContent = fmtInt(KPI_VALUES.vida, lang);
    document.getElementById('kpi-releitura').textContent = fmtInt(KPI_VALUES.releitura, lang);
    document.getElementById('kpi-completo').textContent = KPI_VALUES.completo + '%';
  }

  function renderBaseCounts(lang) {
    var nAll = 0, nPort = 0;
    DATA.forEach(function (d) {
      if (!tierVisible[d[3]] || !scenarioMatches(d)) return;
      nAll++;
      if (d[5] === 'P') nPort++;
    });
    document.getElementById('base-n-todos').textContent = fmtInt(nAll, lang);
    document.getElementById('base-n-portland').textContent = fmtInt(nPort, lang);
    var nDesc = 0;
    DATA.forEach(function (d) {
      /* traços que mudam entre os cenários: valor diferente ou só com desconto */
      if (tierVisible[d[3]] && baseMatches(d) &&
          (d[7] === 1 || (d[6] !== null && d[6] !== undefined && d[6] !== d[1]))) nDesc++;
    });
    document.getElementById('co2-n-com').textContent = fmtInt(nDesc, lang);
  }

  function renderTierCounts(lang) {
    var nP = 0, nS = 0;
    DATA.forEach(function (d) {
      if (!baseMatches(d) || !scenarioMatches(d)) return;
      if (d[3] === 'p') nP++; else nS++;
    });
    document.getElementById('tier-n-p').textContent = fmtInt(nP, lang);
    document.getElementById('tier-n-s').textContent = fmtInt(nS, lang);
  }

  function renderScatterDesc(strings, lang) {
    document.getElementById('scatter-desc').textContent =
      strings.scatterP.replace('{N}', fmtInt(currentData().length, lang));
  }

  /* --------------------------------------------------- gráfico: funil */

  /* Persistido fora da função para sobreviver a renderFunnel ser chamada de
     novo (troca de idioma, toggle de estrato) sem fechar o que a pessoa já
     tinha aberto -- mesmo tratamento que activeCat/tierVisible dão ao
     estado da dispersão. */
  var funnelOpen = {};

  /* Funil clássico em trapézios (#1484, formato escolhido pela Kiê em
     2026-11-02): topo de cada faixa proporcional ao n da etapa, base ao n da
     seguinte; a última etapa termina em retângulo. Largura mínima de 24 px
     para o 466 não sumir. Rótulos à direita, fora da forma. */
  function renderFunnelTrap(strings, lang) {
    var svg = document.getElementById('funnel-trap');
    if (!svg) return;
    var NS = 'http://www.w3.org/2000/svg';
    svg.textContent = '';
    var t = document.createElementNS(NS, 'title');
    t.id = 'funnel-trap-title';
    t.textContent = strings.funnelTitle;
    svg.appendChild(t);
    var cx = 180, maxW = 340, minW = 24, bandH = 50, gap = 6, labelX = 380;
    var max = FUNNEL[0].n;
    function w(n) { return Math.max(minW, maxW * n / max); }
    FUNNEL.forEach(function (st, i) {
      var y = i * (bandH + gap) + 4;
      var w1 = w(st.n);
      var w2 = i < FUNNEL.length - 1 ? w(FUNNEL[i + 1].n) : w1;
      var poly = document.createElementNS(NS, 'polygon');
      poly.setAttribute('points', [
        (cx - w1 / 2) + ',' + y, (cx + w1 / 2) + ',' + y,
        (cx + w2 / 2) + ',' + (y + bandH), (cx - w2 / 2) + ',' + (y + bandH)
      ].join(' '));
      poly.setAttribute('fill', 'var(--green)');
      poly.setAttribute('fill-opacity', String(0.95 - i * 0.15));
      svg.appendChild(poly);
      var num = document.createElementNS(NS, 'text');
      num.setAttribute('x', labelX); num.setAttribute('y', y + 22);
      num.setAttribute('fill', 'var(--ink)');
      num.setAttribute('font-size', '20');
      num.setAttribute('font-weight', '600');
      num.textContent = fmtInt(st.n, lang);
      svg.appendChild(num);
      var lab = document.createElementNS(NS, 'text');
      lab.setAttribute('x', labelX); lab.setAttribute('y', y + 42);
      lab.setAttribute('fill', 'var(--ink-65)');
      lab.setAttribute('font-size', '13');
      lab.textContent = String(strings.funnelStages[st.key]).split(/ — | \(/)[0];
      svg.appendChild(lab);
    });
  }

  function renderFunnel(strings, lang) {
    var list = document.getElementById('funnel-list');
    list.textContent = '';
    var base = FUNNEL[0].n;

    FUNNEL.forEach(function (stage) {
      var isOpen = !!funnelOpen[stage.key];
      var row = document.createElement('div');
      row.className = 'funnel-row' + (isOpen ? ' is-open' : '');

      var head = document.createElement('button');
      head.type = 'button';
      head.className = 'funnel-head';
      head.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
      var label = document.createElement('span');
      label.textContent = strings.funnelStages[stage.key];
      head.appendChild(label);
      var chevron = document.createElement('span');
      chevron.className = 'funnel-chevron';
      chevron.setAttribute('aria-hidden', 'true');
      chevron.textContent = '›';
      head.appendChild(chevron);
      head.addEventListener('click', function () {
        funnelOpen[stage.key] = !funnelOpen[stage.key];
        renderFunnel(i18n.strings(), i18n.current());
      });
      row.appendChild(head);

      var wrap = document.createElement('div');
      wrap.className = 'funnel-bar-wrap';
      var bar = document.createElement('div');
      bar.className = 'funnel-bar';
      /* A ultima etapa (com o desdobramento principal/sensibilidade) fica
         com largura pelo proprio conteudo -- os dois numeros escritos ja
         carregam a proporcao, e uma largura percentual apertaria "+132"
         a zero em telas estreitas (min-width:auto do flex item nao ajuda
         quando o pai tem overflow:hidden e uma largura fixa menor que a
         soma dos dois conteudos). Nas etapas anteriores, sem esse
         desdobramento, a largura proporcional ao universo continua. */
      if (stage.principal == null) {
        bar.style.width = Math.max(16, (stage.n / base) * 100) + '%';
      }

      /* Kiê (2026-10-11): o filtro de qualidade da barra fixa também vale
         para a Etapa 4 -- com o terço mais fraco desligado só fica o 409
         (e vice-versa). */
      var showP = stage.principal != null && tierVisible.p;
      var showS = stage.principal != null && tierVisible.s;
      if (showP) {
        var segP = document.createElement('div');
        segP.className = 'funnel-bar-seg funnel-bar-seg-principal';
        segP.style.flex = '1 1 auto';
        var segPVal = document.createElement('span');
        segPVal.className = 'funnel-bar-count';
        segPVal.textContent = fmtInt(stage.principal, lang);
        segP.appendChild(segPVal);
        bar.appendChild(segP);
      }
      if (showS) {
        var segS = document.createElement('div');
        segS.className = 'funnel-bar-seg funnel-bar-seg-sensibilidade';
        segS.style.flex = '0 0 auto';
        var segSVal = document.createElement('span');
        segSVal.className = 'funnel-bar-count';
        segSVal.textContent = (showP ? '+' : '') + fmtInt(stage.sensibilidade, lang);
        segS.appendChild(segSVal);
        bar.appendChild(segS);
      }
      if (stage.principal == null) {
        var seg = document.createElement('div');
        seg.className = 'funnel-bar-seg funnel-bar-seg-full';
        seg.style.flex = '1';
        var segVal = document.createElement('span');
        segVal.className = 'funnel-bar-count';
        segVal.textContent = fmtInt(stage.n, lang);
        seg.appendChild(segVal);
        bar.appendChild(seg);
      }
      wrap.appendChild(bar);
      row.appendChild(wrap);

      if (stage.principal != null) {
        var legend = document.createElement('div');
        legend.className = 'unit-legend';
        legend.style.marginBottom = '0';
        legend.style.paddingBottom = '0';
        legend.style.borderBottom = 'none';

        var pItem = document.createElement('span');
        pItem.className = 'unit-legend-item';
        var pSw = document.createElement('span');
        pSw.className = 'unit-swatch unit-swatch-nativo';
        pItem.appendChild(pSw);
        var pLbl = document.createElement('span');
        pLbl.textContent = strings.tierPrincipal + ' — ' + fmtInt(stage.principal, lang);
        pItem.appendChild(pLbl);
        if (showP) legend.appendChild(pItem);

        var sItem = document.createElement('span');
        sItem.className = 'unit-legend-item';
        var sSw = document.createElement('span');
        sSw.className = 'unit-swatch unit-swatch-derivado';
        sItem.appendChild(sSw);
        var sLbl = document.createElement('span');
        sLbl.textContent = strings.tierSensibilidade + ' — ' + fmtInt(stage.sensibilidade, lang);
        sItem.appendChild(sLbl);
        if (showS) legend.appendChild(sItem);

        row.appendChild(legend);
      }

      var detail = document.createElement('div');
      detail.className = 'funnel-detail';
      var detailText = document.createElement('p');
      detailText.className = 'funnel-detail-text';
      detailText.textContent = strings.funnelDetails[stage.key];
      detail.appendChild(detailText);
      if (stage.key === 'universo') {
        detail.appendChild(buildDbChart(strings, lang));
      }
      if (stage.key === 'e4') {
        detail.appendChild(buildQualityCriteriaList(strings));
      }
      row.appendChild(detail);

      list.appendChild(row);
    });
  }

  /* Lista dos itens do checklist de qualidade (QA-QF em vigor, QG proposto
     -- ver CRITERIOS_E_NUANCES_RSL.md no repositório da RSL) dentro do
     detalhe da etapa 4 -- pedido da Kie, 2026-09-12. QG fica visualmente
     distinto (rótulo "proposto") porque, ao contrário de QA-QF, ainda não
     é pontuado em nenhuma linha. */
  function buildQualityCriteriaList(strings) {
    var wrap = document.createElement('div');
    wrap.className = 'quality-criteria';

    QUALITY_CRITERIA.forEach(function (item) {
      var row = document.createElement('div');
      row.className = 'quality-criteria-row' + (item.proposto ? ' is-proposto' : '');

      var head = document.createElement('div');
      head.className = 'quality-criteria-head';
      var code = document.createElement('span');
      code.className = 'quality-criteria-code';
      code.textContent = item.key;
      head.appendChild(code);
      var label = document.createElement('span');
      label.className = 'quality-criteria-label';
      label.textContent = strings.qualityCriteria[item.key].label;
      head.appendChild(label);
      if (item.proposto) {
        var tag = document.createElement('span');
        tag.className = 'quality-criteria-tag';
        tag.textContent = strings.qualityCriteriaProposto;
        head.appendChild(tag);
      }
      row.appendChild(head);

      var desc = document.createElement('p');
      desc.className = 'quality-criteria-desc';
      desc.textContent = strings.qualityCriteria[item.key].desc;
      row.appendChild(desc);

      wrap.appendChild(row);
    });

    return wrap;
  }

  /* Sub-gráfico dentro do detalhe da etapa "universo" -- pedido da Kie
     (2026-09-12): mesmos números do slide 22 de /ppt/dissertacao/ (registos
     por base de dados, antes da remoção de duplicatas), mas em ordem
     invertida em relação ao slide -- maior no topo, menor embaixo -- e no
     mesmo estilo de barra (bordada/tintada) das etapas do funil acima. */
  function buildDbChart(strings, lang) {
    var wrap = document.createElement('div');
    wrap.className = 'db-chart';

    var title = document.createElement('div');
    title.className = 'db-chart-title';
    title.textContent = strings.funnelDbChartTitle;
    wrap.appendChild(title);

    var listEl = document.createElement('div');
    listEl.className = 'db-chart-list';
    var sorted = DB_SOURCES.slice().sort(function (a, b) { return b.n - a.n; });
    var max = sorted[0].n;

    sorted.forEach(function (db) {
      var row = document.createElement('div');
      row.className = 'db-chart-row';

      var label = document.createElement('div');
      label.className = 'db-chart-label';
      label.textContent = db.label;
      row.appendChild(label);

      var barWrap = document.createElement('div');
      barWrap.className = 'db-chart-bar-wrap';
      var bar = document.createElement('div');
      bar.className = 'db-chart-bar';
      bar.style.width = (db.n / max) * 100 + '%';
      var count = document.createElement('span');
      count.className = 'db-chart-count';
      count.textContent = fmtInt(db.n, lang);
      bar.appendChild(count);
      barWrap.appendChild(bar);
      row.appendChild(barWrap);

      listEl.appendChild(row);
    });

    wrap.appendChild(listEl);
    return wrap;
  }

  /* ----------------------------------------------------- gráfico: dispersão */

  var activeCat = null; // null = todas visíveis

  function renderScatter(strings) {
    var svg = document.getElementById('scatter-svg');
    while (svg.firstChild) svg.removeChild(svg.firstChild);

    var W = 760, H = 460;
    var padL = 44, padR = 14, padT = 14, padB = 34;
    var innerW = W - padL - padR, innerH = H - padT - padB;

    var maxX = 220, maxY = 4500, minY = -450;

    function x(v) { return padL + (Math.min(v, maxX) / maxX) * innerW; }
    function y(v) { return padT + innerH - ((Math.min(v, maxY) - minY) / (maxY - minY)) * innerH; }

    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);

    // grade + eixos
    var xt = [0, 50, 100, 150, 200];
    xt.forEach(function (v) {
      var xx = x(v);
      svg.appendChild(svgEl('line', { x1: xx, x2: xx, y1: padT, y2: padT + innerH, class: 'scatter-grid-line' }));
      var lbl = svgEl('text', { x: xx, y: H - 14, class: 'scatter-axis-label', 'text-anchor': 'middle' });
      lbl.textContent = v;
      svg.appendChild(lbl);
    });
    var yt = [0, 1125, 2250, 3375, 4500];
    yt.forEach(function (v) {
      var yy = y(v);
      svg.appendChild(svgEl('line', { x1: padL, x2: W - padR, y1: yy, y2: yy, class: 'scatter-grid-line' }));
      var lbl = svgEl('text', { x: padL - 6, y: yy + 3, class: 'scatter-axis-label', 'text-anchor': 'end' });
      lbl.textContent = v;
      svg.appendChild(lbl);
    });

    var xLabel = svgEl('text', { x: padL + innerW / 2, y: H - 1, class: 'scatter-axis-label', 'text-anchor': 'middle' });
    xLabel.textContent = strings.scatterXLabel;
    svg.appendChild(xLabel);

    var yLabel = svgEl('text', {
      x: 12, y: padT + innerH / 2, class: 'scatter-axis-label', 'text-anchor': 'middle',
      transform: 'rotate(-90 12 ' + (padT + innerH / 2) + ')'
    });
    yLabel.textContent = strings.scatterYLabel;
    svg.appendChild(yLabel);

    var tooltip = document.getElementById('scatter-tooltip');
    var wrap = document.getElementById('scatter-wrap');

    currentData().forEach(function (d) {
      var cat = CATCODE[d[2]];
      var cx = x(d[0]), cy = y(d[1]);
      var c = svgEl('circle', {
        cx: cx, cy: cy, r: 3.4,
        fill: 'var(--cat-' + cat + ')',
        class: 'scatter-pt' + (activeCat && activeCat !== cat ? ' is-dim' : ''),
        'data-cat': cat
      });
      c.addEventListener('mousemove', function (ev) {
        tooltip.innerHTML = (d[4] ? '<b>' + escHtml(d[4]) + '</b><br>' : '') + strings.cats[cat] + '<br>' +
          strings.scatterXLabel.replace(/\s*\(.*/, '') + ': ' + d[0] + ' MPa<br>' +
          'CO₂: ' + d[1] + ' kg/m³<br>' +
          strings.tooltipCi + ': ' + (d[0] ? (d[1] / d[0]).toFixed(2) : '—');
        positionTooltip(tooltip, wrap, ev);
        tooltip.classList.add('is-visible');
      });
      c.addEventListener('mouseleave', function () {
        tooltip.classList.remove('is-visible');
      });
      svg.appendChild(c);
    });
  }

  function renderLegend(strings) {
    var box = document.getElementById('cat-legend');
    box.textContent = '';
    var counts = {};
    currentData().forEach(function (d) {
      var cat = CATCODE[d[2]];
      counts[cat] = (counts[cat] || 0) + 1;
    });

    CATS.forEach(function (cat) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'cat-chip' + (activeCat && activeCat !== cat ? ' is-off' : '');

      var sw = document.createElement('span');
      sw.className = 'cat-swatch';
      sw.style.background = 'var(--cat-' + cat + ')';
      btn.appendChild(sw);

      var label = document.createElement('span');
      label.textContent = strings.cats[cat];
      if (strings.catsDesc && strings.catsDesc[cat]) {
        label.title = strings.catsDesc[cat];
        label.classList.add('has-desc');
      }
      btn.appendChild(label);

      var n = document.createElement('span');
      n.className = 'cat-n';
      n.textContent = counts[cat] || 0;
      btn.appendChild(n);

      btn.addEventListener('click', function () {
        activeCat = activeCat === cat ? null : cat;
        renderLegend(strings);
        updateDim();
      });

      box.appendChild(btn);
    });
  }

  function updateDim() {
    var pts = document.querySelectorAll('.scatter-pt');
    for (var i = 0; i < pts.length; i++) {
      var cat = pts[i].getAttribute('data-cat');
      pts[i].classList.toggle('is-dim', !!(activeCat && activeCat !== cat));
    }
  }

  /* --------------------------------------------------------- forest-style */

  /* forestOpen guarda que familia esta expandida (chave 'cat:<letra>' ou
     'overall'), sobrevive a re-renders (troca de idioma, filtro de estrato)
     do mesmo jeito que funnelOpen faz para o funil da triagem acima. */
  var forestOpen = {};

  function renderForest(strings) {
    var list = document.getElementById('forest-list');
    list.textContent = '';

    var cit = forestMetric !== 'ci';
    var byCat = {};
    CATS.forEach(function (c) { byCat[c] = []; });
    var allItems = [];
    var data = currentData();
    var nCit = 0;
    data.forEach(function (d) {
      var cat = CATCODE[d[2]];
      var fck = d[0], co2 = d[1], vida = vidaDoPar(d);
      var ci = fck ? co2 / fck : null;
      if (ci === null || ci <= 0) return;
      if (vida) nCit++;
      if (cit && !vida) return;
      var item = { ci: cit ? ci / vida : ci, fck: fck, co2: co2, vida: vida, cit: cit,
                   tier: TIERCODE[d[3]], label: d[4], sub: d[8] || null };
      byCat[cat].push(item);
      allItems.push(item);
    });

    document.getElementById('forest-title').textContent = cit ? strings.forestTitleCit : strings.forestTitle;
    document.getElementById('forest-desc').textContent = cit
      ? strings.forestPCit.replace('{n}', nCit).replace('{total}', data.length) + ' ' + strings['forestP_' + forestMetric]
      : strings.forestP;
    document.getElementById('forest-n-ci').textContent = data.length;
    METRICS.slice(1).forEach(function (m) {
      var el = document.getElementById('forest-n-' + m);
      if (!el) return;
      var n = 0;
      var save = forestMetric;
      forestMetric = m;
      data.forEach(function (d) { if (vidaDoPar(d)) n++; });
      forestMetric = save;
      el.textContent = n;
    });

    // F28: estimativa do modelo para o subconjunto que está no ecrã
    var mod = modeloCenario();
    renderForestLegenda(strings);

    // escala: ci até 12 kg CO₂-eq/(m³·MPa); ci_t até 0,4 por ano (~p88 dos pares); alarga para caber
    // o IC 95% de cada família do modelo (o intervalo de predição pode passar e fica com a ponta cortada)
    var maxCi = cit ? 0.4 : 12;
    if (mod && mod.familias) {
      Object.keys(mod.familias).forEach(function (f) {
        var m = mod.familias[f];
        if (m && m.estudos >= MODELO_MIN_ESTUDOS && byCat[f] && byCat[f].length && m.ub !== null &&
            m.ub !== undefined && m.ub > maxCi &&
            m.ub < (cit ? 1.5 : 40)) maxCi = m.ub * 1.04;
      });
    }
    function pos(v) { return Math.max(0, Math.min(v, maxCi)) / maxCi * 100; }
    pos.max = maxCi;

    var rows = CATS.map(function (cat) {
      var items = byCat[cat];
      var m = mod && mod.familias ? mod.familias[cat] : null;
      // uma família com um só estudo não tem estimativa útil (o IC é só a variância entre estudos)
      if (m && (m.mu === null || m.mu === undefined || !(m.estudos >= MODELO_MIN_ESTUDOS))) m = null;
      return { cat: cat, med: median(items.map(function (it) { return it.ci; })), items: items, m: m };
    }).filter(function (r) { return r.med !== null; });
    rows.sort(function (a, b) { return (a.m ? a.m.mu : a.med) - (b.m ? b.m.mu : b.med); });

    rows.forEach(function (r) {
      list.appendChild(buildForestItem(
        'cat:' + r.cat, strings.cats[r.cat], r.med, 'var(--cat-' + r.cat + ')', pos, r.items, strings, r.m
      ));
    });

    if (!allItems.length) return;
    var overall = median(allItems.map(function (it) { return it.ci; }));
    var g = mod && mod.global && mod.global.mu !== null && mod.global.mu !== undefined ? mod.global : null;
    var item = buildForestItem('overall', strings.forestOverall, overall, 'var(--ink)', pos, allItems, strings, g);
    item.classList.add('forest-item-overall');
    list.appendChild(item);
  }

  /* F28: chave do cenário do modelo a partir dos filtros do painel */
  function modeloCenario() {
    if (!MODELO || !MODELO.cenarios) return null;
    var est = tierVisible.p && tierVisible.s ? 'ps' : (tierVisible.p ? 'p' : 's');
    var key = [est, baseFilter, co2Scenario, forestMetric].join('|');
    return MODELO.cenarios[key] || null;
  }

  function renderForestLegenda(strings) {
    var box = document.getElementById('forest-legend');
    if (!box) return;
    box.textContent = '';
    if (!MODELO) { box.hidden = true; return; }
    box.hidden = false;
    box.setAttribute('aria-label', strings.forestMarcasAria);
    [['forest-leg-modelo', strings.forestLegModelo], ['forest-leg-mediana', strings.forestLegMediana, 'mediana'],
     ['forest-leg-media', strings.forestLegMedia, 'media'],
     ['forest-leg-ip', strings.forestLegIP]].forEach(function (l) {
      var it = document.createElement(l[2] ? 'label' : 'span');
      it.className = 'forest-leg-item' + (l[2] ? ' forest-leg-toggle' : '');
      if (l[2]) {
        var cb = document.createElement('input');
        cb.type = 'checkbox';
        cb.id = 'forest-marca-' + l[2];
        cb.checked = forestMarcas[l[2]];
        cb.addEventListener('change', function () {
          forestMarcas[l[2]] = cb.checked;
          try { window.localStorage.setItem(MARCAS_KEY, JSON.stringify(forestMarcas)); } catch (e) {}
          renderForest(strings);
        });
        it.appendChild(cb);
      }
      var sw = document.createElement('span');
      sw.className = 'forest-leg-sw ' + l[0];
      sw.setAttribute('aria-hidden', 'true');
      it.appendChild(sw);
      it.appendChild(document.createTextNode(l[1]));
      box.appendChild(it);
    });
    var nota = document.getElementById('forest-modelo-nota');
    if (nota) nota.textContent = strings.forestModeloNota.replace('{data}', MODELO.gerado || '');
  }

  /* barra do IC (ou do IP) entre lb e ub, cortada à escala, com seta quando passa do limite */
  function forestIntervalo(track, lb, ub, pos, cls, color, maxCi) {
    if (lb === null || lb === undefined || ub === null || ub === undefined) return;
    var el = document.createElement('div');
    el.className = cls + (ub > maxCi ? ' clip-r' : '') + (lb < 0 ? ' clip-l' : '');
    el.style.left = pos(lb) + '%';
    el.style.width = Math.max(0, pos(ub) - pos(lb)) + '%';
    if (color) el.style.setProperty('--fc', color);
    track.appendChild(el);
  }

  /* ci com 2 casas; ci_t (~0,01–1 por ano) com 3 */
  function fmtCi(v) {
    return v.toFixed(forestMetric === 'ci' ? 2 : 3);
  }

  function buildForestItem(key, label, med, color, pos, items, strings, m) {
    var wrap = document.createElement('div');
    wrap.className = 'forest-item' + (forestOpen[key] ? ' is-open' : '');

    var head = document.createElement('button');
    head.type = 'button';
    head.className = 'forest-head';
    head.addEventListener('click', function () {
      forestOpen[key] = !forestOpen[key];
      renderForest(strings);
    });

    var name = document.createElement('div');
    name.className = 'forest-name';
    var chevron = document.createElement('span');
    chevron.className = 'forest-chevron';
    chevron.setAttribute('aria-hidden', 'true');
    chevron.textContent = '›';
    name.appendChild(chevron);
    var nameText = document.createElement('span');
    nameText.textContent = label;
    if (key.indexOf('cat:') === 0) {
      var descCat = key.slice(4);
      if (strings.catsDesc && strings.catsDesc[descCat]) {
        nameText.title = strings.catsDesc[descCat];
        nameText.classList.add('has-desc');
      }
    }
    name.appendChild(nameText);
    head.appendChild(name);

    var track = document.createElement('div');
    track.className = 'forest-track';
    var bg = document.createElement('div');
    bg.className = 'forest-bar-bg';
    track.appendChild(bg);
    var maxCi = pos.max;
    var media = mean(items.map(function (it) { return it.ci; }));
    if (forestMarcas.media && media !== null) {
      var mean0 = document.createElement('div');
      mean0.className = 'forest-bar forest-bar-media';
      mean0.style.left = pos(media) + '%';
      mean0.style.borderColor = color;
      track.appendChild(mean0);
    }
    if (m) {
      // F28: modelo (losango + IC 95%) e a mediana como círculo vazio
      if (key === 'overall') forestIntervalo(track, m.pi_lb, m.pi_ub, pos, 'forest-ip', color, maxCi);
      forestIntervalo(track, m.lb, m.ub, pos, 'forest-ci', color, maxCi);
      if (forestMarcas.mediana) {
        var med0 = document.createElement('div');
        med0.className = 'forest-bar forest-bar-mediana';
        med0.style.left = pos(med) + '%';
        med0.style.borderColor = color;
        track.appendChild(med0);
      }
      var dia = document.createElement('div');
      dia.className = 'forest-diamond';
      dia.style.left = pos(m.mu) + '%';
      dia.style.background = color;
      track.appendChild(dia);
    } else {
      var bar = document.createElement('div');
      bar.className = 'forest-bar';
      bar.style.left = pos(med) + '%';
      bar.style.background = color;
      track.appendChild(bar);
    }
    head.appendChild(track);

    var val = document.createElement('div');
    val.className = 'forest-value';
    if (m) {
      val.innerHTML = '<b>' + fmtCi(m.mu) + '</b>' +
        '<span class="forest-ic">[' + fmtCi(m.lb) + '–' + fmtCi(m.ub) + ']</span>' +
        '<span class="forest-ic">n=' + items.length + '</span>';
      var tip = strings.forestTipMediana + ' ' + fmtCi(med) +
        (media !== null ? ' · ' + strings.forestTipMedia + ' ' + fmtCi(media) : '');
      if (key === 'overall' && m.pi_lb !== null && m.pi_lb !== undefined) {
        tip += ' · ' + strings.forestTipIP + ' ' + fmtCi(m.pi_lb) + '–' + fmtCi(m.pi_ub) +
          (m.i2 !== null && m.i2 !== undefined ? ' · I² ' + m.i2.toFixed(1) + '%' : '');
      }
      head.title = tip;
    } else {
      val.innerHTML = '<b>' + fmtCi(med) + '</b> · n=' + items.length;
      if (MODELO && key !== 'overall') head.title = strings.forestSemModelo;
      if (media !== null) head.title = (head.title ? head.title + ' · ' : '') + strings.forestTipMedia + ' ' + fmtCi(media);
    }
    head.appendChild(val);

    wrap.appendChild(head);

    var detail = document.createElement('div');
    detail.className = 'forest-detail';
    if (key === 'cat:opc') {
      detail.appendChild(buildSubfamList(items, color, pos, strings));
    } else {
      detail.appendChild(buildStudyList(items, color, pos, strings));
    }
    wrap.appendChild(detail);

    return wrap;
  }

  function buildStudyList(items, color, pos, strings) {
    var subList = document.createElement('div');
    subList.className = 'forest-sub-list';
    items.slice().sort(function (a, b) { return a.ci - b.ci; }).forEach(function (it) {
      subList.appendChild(buildForestSubRow(it, color, pos, strings));
    });
    return subList;
  }

  /* F12 (Kie, 2026-10-10): dentro do «cimento Portland de referencia» os
     estudos aparecem agrupados pela subfamilia do cimento (9.º campo do par,
     ver SUBFAM), cada uma com um botao (i) que explica o tipo e cita a norma.
     Ordem: tipos declarados pela mediana; «sem tipo» e «nao declarado» no fim. */
  var SUBFAM_FIM = { portland_sem_tipo: 1, nao_declarado: 2 };
  var forestInfo = {};

  function subfamText(code, field, strings) {
    var s = SUBFAM[code] || SUBFAM.nao_declarado;
    var lg = strings.subfamLang || 'pt';
    if (field === 'info') return s[lg + '_i'] || s.en_i || s.pt_i;
    return s[lg] || s.en || s.pt;
  }

  function buildSubfamList(items, color, pos, strings) {
    var groups = {};
    items.forEach(function (it) {
      var code = it.sub && SUBFAM[it.sub] ? it.sub : 'nao_declarado';
      (groups[code] = groups[code] || []).push(it);
    });
    var rows = Object.keys(groups).map(function (code) {
      return { code: code, med: median(groups[code].map(function (it) { return it.ci; })), items: groups[code] };
    });
    rows.sort(function (a, b) {
      var fa = SUBFAM_FIM[a.code] || 0, fb = SUBFAM_FIM[b.code] || 0;
      return fa !== fb ? fa - fb : a.med - b.med;
    });
    var list = document.createElement('div');
    list.className = 'forest-subfam-list';
    rows.forEach(function (r) {
      list.appendChild(buildSubfamItem(r, color, pos, strings));
    });
    return list;
  }

  function buildSubfamItem(r, color, pos, strings) {
    var key = 'sub:' + r.code;
    var wrap = document.createElement('div');
    wrap.className = 'forest-item forest-subfam' + (forestOpen[key] ? ' is-open' : '') +
      (forestInfo[r.code] ? ' info-open' : '');

    var top = document.createElement('div');
    top.className = 'forest-subfam-top';

    var info = document.createElement('button');
    info.type = 'button';
    info.className = 'forest-info-btn';
    info.textContent = 'i';
    info.title = strings.subfamInfoLabel;
    info.setAttribute('aria-label', strings.subfamInfoLabel + ': ' + subfamText(r.code, 'label', strings));
    info.setAttribute('aria-expanded', forestInfo[r.code] ? 'true' : 'false');
    info.addEventListener('click', function (e) {
      e.stopPropagation();
      forestInfo[r.code] = !forestInfo[r.code];
      renderForest(strings);
    });
    top.appendChild(info);

    var head = document.createElement('button');
    head.type = 'button';
    head.className = 'forest-subfam-head';
    head.addEventListener('click', function () {
      forestOpen[key] = !forestOpen[key];
      renderForest(strings);
    });

    var name = document.createElement('div');
    name.className = 'forest-sub-name';
    var chevron = document.createElement('span');
    chevron.className = 'forest-chevron';
    chevron.setAttribute('aria-hidden', 'true');
    chevron.textContent = '›';
    name.appendChild(chevron);
    var text = document.createElement('span');
    text.className = 'forest-sub-label forest-subfam-label';
    text.textContent = subfamText(r.code, 'label', strings);
    name.appendChild(text);
    head.appendChild(name);

    var track = document.createElement('div');
    track.className = 'forest-track forest-track-sub';
    var bg = document.createElement('div');
    bg.className = 'forest-bar-bg';
    track.appendChild(bg);
    var bar = document.createElement('div');
    bar.className = 'forest-bar';
    bar.style.left = pos(r.med) + '%';
    bar.style.background = color;
    track.appendChild(bar);
    var mediaSub = mean(r.items.map(function (it) { return it.ci; }));
    if (forestMarcas.media && mediaSub !== null) {
      var meanSub = document.createElement('div');
      meanSub.className = 'forest-bar forest-bar-media';
      meanSub.style.left = pos(mediaSub) + '%';
      meanSub.style.borderColor = color;
      track.appendChild(meanSub);
    }
    head.appendChild(track);

    var val = document.createElement('div');
    val.className = 'forest-value forest-sub-value';
    val.innerHTML = '<b>' + fmtCi(r.med) + '</b> · n=' + r.items.length;
    head.appendChild(val);
    top.appendChild(head);
    wrap.appendChild(top);

    if (forestInfo[r.code]) {
      var box = document.createElement('div');
      box.className = 'forest-info';
      box.textContent = subfamText(r.code, 'info', strings);
      wrap.appendChild(box);
    }

    var detail = document.createElement('div');
    detail.className = 'forest-detail';
    detail.appendChild(buildStudyList(r.items, color, pos, strings));
    wrap.appendChild(detail);
    return wrap;
  }

  function buildForestSubRow(it, color, pos, strings) {
    var row = document.createElement('div');
    row.className = 'forest-sub-row';

    var name = document.createElement('div');
    name.className = 'forest-sub-name';
    var text = document.createElement('span');
    text.className = 'forest-sub-label';
    text.textContent = it.label || strings.forestSemLabel;
    if (it.label) name.title = it.label;
    name.appendChild(text);
    if (it.tier === 'sensibilidade') {
      var dot = document.createElement('span');
      dot.className = 'tier-swatch tier-swatch-s forest-sub-tier';
      dot.title = strings.tierSensibilidade;
      name.appendChild(dot);
    }
    row.appendChild(name);

    var track = document.createElement('div');
    track.className = 'forest-track forest-track-sub';
    var bg = document.createElement('div');
    bg.className = 'forest-bar-bg';
    track.appendChild(bg);
    var dotEl = document.createElement('div');
    dotEl.className = 'forest-bar forest-bar-sub';
    dotEl.style.left = pos(it.ci) + '%';
    dotEl.style.background = color;
    track.appendChild(dotEl);
    row.appendChild(track);

    var val = document.createElement('div');
    val.className = 'forest-value forest-sub-value';
    val.innerHTML = '<b>' + fmtCi(it.ci) + '</b>' +
      '<span class="forest-sub-raw">' + it.fck + ' MPa · ' + it.co2 + ' kg/m³' +
      (it.cit ? ' · ' + it.vida + ' ' + strings.forestAnos : '') + '</span>';
    row.appendChild(val);

    return row;
  }

  /* --------------------------------------------------- unidades de CO2 */

  var UNIT_PENDENTE_ORDER = ['m2', 'tonelada', 'kg', 'elemento', 'metro_linear', 'ja_mpa', 'energia', 'especime', 'sem_referencia', 'outro'];

  function renderUnitChart(strings) {
    var legend = document.getElementById('unit-legend');
    legend.textContent = '';
    [
      { kind: 'nativo', label: strings.unitChartKindNativo },
      { kind: 'derivado', label: strings.unitChartKindDerivado },
      { kind: 'pendente', label: strings.unitChartKindPendente },
      { kind: 'excluido', label: strings.unitChartKindExcluido }
    ].forEach(function (it) {
      var chip = document.createElement('span');
      chip.className = 'unit-legend-item';
      var sw = document.createElement('span');
      sw.className = 'unit-swatch unit-swatch-' + it.kind;
      chip.appendChild(sw);
      var lbl = document.createElement('span');
      lbl.textContent = it.label;
      chip.appendChild(lbl);
      legend.appendChild(chip);
    });

    var list = document.getElementById('unit-chart-list');
    list.textContent = '';

    var byKindCat = {};
    UNIT_STATS.forEach(function (u) { byKindCat[u.kind + ':' + u.cat] = u.n; });

    var rows = [
      { label: strings.unitChartKindNativo, n: byKindCat['nativo:m3'] || 0, kind: 'nativo' },
      { label: strings.unitChartKindDerivado, n: byKindCat['derivado:m3'] || 0, kind: 'derivado' }
    ];
    UNIT_PENDENTE_ORDER.forEach(function (cat) {
      var n = byKindCat['pendente:' + cat] || 0;
      if (n > 0) rows.push({ label: strings.unitCats[cat], n: n, kind: 'pendente' });
    });
    var pendRows = rows.slice(2).sort(function (a, b) { return b.n - a.n; });
    rows = rows.slice(0, 2).concat(pendRows);
    /* Kiê (2026-10-13): os valores já em kg/m³ que ficaram fora da análise têm
       barra própria, clicável, com cada linha e o motivo (UNIT_EXCLUDED). */
    var nExcl = byKindCat['excluido:m3'] || 0;
    if (nExcl > 0) rows.push({ label: strings.unitExcluidoBar, n: nExcl, kind: 'excluido' });

    var maxN = Math.max.apply(null, rows.map(function (r) { return r.n; })) || 1;

    rows.forEach(function (r) {
      var row = document.createElement('div');
      row.className = 'unit-row';

      var name = document.createElement('div');
      name.className = 'unit-name';
      name.textContent = r.label;
      row.appendChild(name);

      var track = document.createElement('div');
      track.className = 'unit-track';
      var bar = document.createElement('div');
      bar.className = 'unit-bar unit-bar-' + r.kind;
      bar.style.width = Math.max(2, (r.n / maxN) * 100) + '%';
      track.appendChild(bar);
      row.appendChild(track);

      var val = document.createElement('div');
      val.className = 'unit-value';
      val.textContent = r.n;
      row.appendChild(val);

      if (r.kind !== 'excluido') {
        list.appendChild(row);
        return;
      }
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'unit-row unit-row-btn';
      btn.setAttribute('aria-expanded', 'false');
      btn.setAttribute('title', strings.unitExcluidoHint);
      while (row.firstChild) btn.appendChild(row.firstChild);
      var panel = buildExcludedPanel(strings);
      panel.hidden = true;
      btn.addEventListener('click', function () {
        var open = panel.hidden;
        panel.hidden = !open;
        btn.setAttribute('aria-expanded', open ? 'true' : 'false');
      });
      list.appendChild(btn);
      list.appendChild(panel);
    });
  }

  function buildExcludedPanel(strings) {
    var wrap = document.createElement('div');
    wrap.className = 'unit-excl';
    var table = document.createElement('table');
    table.className = 'unit-excl-table';
    var head = document.createElement('tr');
    strings.unitExcluidoCols.forEach(function (c) {
      var th = document.createElement('th');
      th.textContent = c;
      head.appendChild(th);
    });
    var thead = document.createElement('thead');
    thead.appendChild(head);
    table.appendChild(thead);
    var tbody = document.createElement('tbody');
    UNIT_EXCLUDED.forEach(function (x) {
      var tr = document.createElement('tr');
      [x.estudo || ('#' + x.row_id), x.material, x.fck, x.co2 + ' ' + (x.unidade || ''), x.motivo].forEach(function (v, i) {
        var td = document.createElement('td');
        td.textContent = v == null ? '' : String(v);
        td.setAttribute('data-label', strings.unitExcluidoCols[i]);
        if (i === 2) td.className = 'num';
        tr.appendChild(td);
      });
      tbody.appendChild(tr);
    });
    table.appendChild(tbody);
    wrap.appendChild(table);
    return wrap;
  }

  /* ------------------------------------------- mapa de países + rede de citações

     Kiê (2026-10-13/14): mapa de publicações pelo país do autor de
     correspondência e linha temporal com as citações entre os artigos
     incluídos. Dois universos (F17-5): todos os Elegíveis (por omissão) ou só
     os estudos com par no painel. Dados em /metanalise/dados/mapa.json
     (metanalise-export-mapa.py no repositório da RSL) e geometria em
     /metanalise/dados/mundo.json (Natural Earth 1:110m, Equal Earth). Os dois
     ficheiros só são pedidos quando a página abre, uma vez. */

  var UNIV_KEY = 'kl-meta-universo';
  var universo = 'todos';
  try {
    var savedU = window.localStorage.getItem(UNIV_KEY);
    if (savedU === 'meta') universo = 'meta';
  } catch (e) {}
  var MAPA = { mundo: null, dados: null, pedido: null, erro: false };
  var paisListaAberta = false;
  /* cartões fixados na rede de citações (ids dos artigos, pela ordem em que
     foram fixados) */
  var redePins = [];
  var redePinEls = {};
  var redePosicionar = function () {};
  var redeOuvintes = false;

  function carregarMapa(onReady) {
    if (MAPA.mundo && MAPA.dados) { onReady(); return; }
    if (!MAPA.pedido) {
      MAPA.pedido = Promise.all([
        fetch('/metanalise/dados/mundo.json').then(function (r) { return r.json(); }),
        fetch('/metanalise/dados/mapa.json').then(function (r) { return r.json(); })
      ]).then(function (res) {
        MAPA.mundo = res[0];
        MAPA.dados = res[1];
      }).catch(function () { MAPA.erro = true; });
    }
    MAPA.pedido.then(onReady);
  }

  function artigosUniverso() {
    var arts = MAPA.dados.artigos;
    return universo === 'meta' ? arts.filter(function (a) { return a.meta; }) : arts;
  }

  var DISPLAY_LANG = { PT: 'pt-PT', EN: 'en', ZH: 'zh-Hans' };
  function nomePais(iso2, lang, fallback) {
    try {
      var dn = new Intl.DisplayNames([DISPLAY_LANG[lang] || 'pt'], { type: 'region' });
      return dn.of(iso2) || fallback;
    } catch (e) {
      return fallback;
    }
  }

  /* 6 classes de um só tom (verde do site), do claro ao escuro. */
  var MAPA_CLASSES = [1, 2, 5, 10, 20, 40];
  var MAPA_ALPHA = [0.16, 0.3, 0.45, 0.62, 0.8, 1];
  function classeDe(n) {
    var c = -1;
    for (var i = 0; i < MAPA_CLASSES.length; i++) if (n >= MAPA_CLASSES[i]) c = i;
    return c;
  }
  function fillClasse(c) {
    return c < 0 ? 'var(--ink-16)' : 'rgba(var(--spec-rgb), ' + MAPA_ALPHA[c] + ')';
  }

  function syncUniversoRadios(lang) {
    ['mapa', 'rede'].forEach(function (onde) {
      ['todos', 'meta'].forEach(function (u) {
        var r = document.getElementById('univ-' + onde + '-' + u);
        if (r) r.checked = universo === u;
      });
    });
    if (!MAPA.dados) return;
    var nT = MAPA.dados.n, nM = MAPA.dados.n_meta;
    ['mapa', 'rede'].forEach(function (onde) {
      var a = document.getElementById('univ-' + onde + '-n-todos');
      var b = document.getElementById('univ-' + onde + '-n-meta');
      if (a) a.textContent = fmtInt(nT, lang);
      if (b) b.textContent = fmtInt(nM, lang);
    });
  }

  function tooltipLinhas(tooltip, linhas) {
    tooltip.textContent = '';
    linhas.forEach(function (l, i) {
      if (i) tooltip.appendChild(document.createElement('br'));
      if (l.b) {
        var b = document.createElement('b');
        b.textContent = l.b;
        tooltip.appendChild(b);
        if (l.t) tooltip.appendChild(document.createTextNode(' ' + l.t));
      } else {
        tooltip.appendChild(document.createTextNode(l.t));
      }
    });
  }

  function renderMapa(strings, lang) {
    var svg = document.getElementById('mapa-svg');
    if (!svg) return;
    carregarMapa(function () {
      if (MAPA.erro) { document.getElementById('mapa-wrap').textContent = strings.mapaErro; return; }
      syncUniversoRadios(lang);
      var arts = artigosUniverso();
      var cont = {}, contMeta = {}, iso2 = {};
      arts.forEach(function (a) {
        if (!a.iso3) return;
        cont[a.iso3] = (cont[a.iso3] || 0) + 1;
        if (a.meta) contMeta[a.iso3] = (contMeta[a.iso3] || 0) + 1;
        iso2[a.iso3] = a.iso2;
      });
      var M = MAPA.mundo;
      svg.setAttribute('viewBox', '0 0 ' + M.largura + ' ' + M.altura);
      svg.textContent = '';
      var wrap = document.getElementById('mapa-wrap');
      var tooltip = document.getElementById('mapa-tooltip');
      var desenhados = {};
      M.paises.forEach(function (p) {
        var n = p.iso3 ? (cont[p.iso3] || 0) : 0;
        var path = svgEl('path', { d: p.d, 'class': 'mapa-pais' + (n ? ' tem' : '') });
        path.style.fill = fillClasse(classeDe(n));
        if (n) {
          desenhados[p.iso3] = true;
          path.addEventListener('mousemove', function (ev) {
            var nome = nomePais(p.iso2, lang, p.nome);
            var linhas = [{ b: nome }, { t: strings.mapaTipN.replace('{n}', fmtInt(n, lang)) }];
            if (universo === 'todos') linhas.push({ t: strings.mapaTipMeta.replace('{n}', fmtInt(contMeta[p.iso3] || 0, lang)) });
            tooltipLinhas(tooltip, linhas);
            tooltip.classList.add('is-visible');
            positionTooltip(tooltip, wrap, ev);
          });
          path.addEventListener('mouseleave', function () { tooltip.classList.remove('is-visible'); });
        }
        svg.appendChild(path);
      });
      svg.setAttribute('aria-label', strings.mapaAria);

      /* legenda das classes */
      var leg = document.getElementById('mapa-legend');
      leg.textContent = '';
      var tit = document.createElement('span');
      tit.className = 'mapa-legend-titulo';
      tit.textContent = strings.mapaLegenda;
      leg.appendChild(tit);
      MAPA_CLASSES.forEach(function (lo, i) {
        var hi = i + 1 < MAPA_CLASSES.length ? MAPA_CLASSES[i + 1] - 1 : null;
        var item = document.createElement('span');
        item.className = 'mapa-legend-item';
        var sw = document.createElement('span');
        sw.className = 'mapa-swatch';
        sw.style.background = fillClasse(i);
        item.appendChild(sw);
        item.appendChild(document.createTextNode(hi === null ? lo + '+' : (lo === hi ? String(lo) : lo + '–' + hi)));
        leg.appendChild(item);
      });

      /* lista ordenada (vista em tabela, legível sem cor e no telemóvel) */
      var lista = document.getElementById('pais-list');
      lista.textContent = '';
      var ordem = Object.keys(cont).sort(function (a, b) { return cont[b] - cont[a] || (a < b ? -1 : 1); });
      var max = ordem.length ? cont[ordem[0]] : 1;
      var TOPO = 15;
      ordem.forEach(function (iso3, idx) {
        if (!paisListaAberta && idx >= TOPO) return;
        var li = document.createElement('li');
        li.className = 'pais-row';
        var nome = document.createElement('span');
        nome.className = 'pais-nome';
        nome.textContent = nomePais(iso2[iso3], lang, iso3);
        var barWrap = document.createElement('span');
        barWrap.className = 'pais-bar-wrap';
        var bar = document.createElement('span');
        bar.className = 'pais-bar';
        bar.style.width = (100 * cont[iso3] / max) + '%';
        barWrap.appendChild(bar);
        var num = document.createElement('span');
        num.className = 'pais-n';
        num.textContent = fmtInt(cont[iso3], lang);
        li.appendChild(nome);
        li.appendChild(barWrap);
        li.appendChild(num);
        lista.appendChild(li);
      });
      var btn = document.getElementById('pais-mais');
      btn.hidden = ordem.length <= TOPO;
      btn.textContent = paisListaAberta ? strings.mapaVerMenos : strings.mapaVerTodos.replace('{n}', fmtInt(ordem.length, lang));
      btn.setAttribute('aria-expanded', paisListaAberta ? 'true' : 'false');
      btn.onclick = function () { paisListaAberta = !paisListaAberta; renderMapa(strings, lang); };
      document.getElementById('mapa-resumo').textContent = strings.mapaResumo
        .replace('{n}', fmtInt(arts.length, lang)).replace('{p}', fmtInt(ordem.length, lang));
      void desenhados;
    });
  }

  function renderRede(strings, lang) {
    var svg = document.getElementById('rede-svg');
    if (!svg) return;
    carregarMapa(function () {
      if (MAPA.erro) { document.getElementById('rede-wrap').textContent = strings.mapaErro; return; }
      syncUniversoRadios(lang);
      var arts = artigosUniverso();
      var porId = {};
      arts.forEach(function (a) { porId[a.id] = a; });
      var anos = arts.map(function (a) { return a.ano; });
      var a0 = Math.min.apply(null, anos), a1 = Math.max.apply(null, anos);
      var nAnos = a1 - a0 + 1;
      var porAno = {};
      arts.forEach(function (a) { (porAno[a.ano] = porAno[a.ano] || []).push(a); });
      var W = 960, ML = 8, MR = 8, MT = 14, PASSO = 9;
      var banda = (W - ML - MR) / nAnos;
      var colunas = Math.max(1, Math.floor((banda - 6) / PASSO));
      var maxLinhas = 0;
      Object.keys(porAno).forEach(function (k) {
        maxLinhas = Math.max(maxLinhas, Math.ceil(porAno[k].length / colunas));
      });
      var altPlot = maxLinhas * PASSO + 10;
      var H = MT + altPlot + 30;
      var base = MT + altPlot;
      var pos = {};
      Object.keys(porAno).forEach(function (k) {
        var lst = porAno[k];
        var x0 = ML + (Number(k) - a0) * banda + (banda - colunas * PASSO) / 2 + PASSO / 2;
        lst.forEach(function (a, i) {
          var col = i % colunas, lin = Math.floor(i / colunas);
          pos[a.id] = { x: x0 + col * PASSO, y: base - PASSO / 2 - lin * PASSO };
        });
      });
      svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
      svg.textContent = '';
      svg.setAttribute('aria-label', strings.redeAria);

      /* eixo dos anos */
      for (var y = a0; y <= a1; y++) {
        var cx = ML + (y - a0 + 0.5) * banda;
        if (nAnos > 12 && (y - a0) % 2 && y !== a1) continue;
        var t = svgEl('text', { x: cx, y: base + 18, 'text-anchor': 'middle', 'class': 'rede-ano' });
        t.textContent = y;
        svg.appendChild(t);
      }
      svg.appendChild(svgEl('line', { x1: ML, x2: W - MR, y1: base + 3, y2: base + 3, 'class': 'rede-base' }));

      /* ligações: de quem cita (mais recente) para o citado (anterior) */
      var gLig = svgEl('g', { 'class': 'rede-ligacoes' });
      var ligs = [];
      var citadoPor = {};
      arts.forEach(function (a) {
        a.cita.forEach(function (b) {
          if (!porId[b]) return;
          citadoPor[b] = (citadoPor[b] || 0) + 1;
          var p = pos[a.id], q = pos[b];
          var mx = (p.x + q.x) / 2, dy = Math.max(18, Math.abs(p.x - q.x) * 0.35);
          var my = Math.min(p.y, q.y) - dy;
          var path = svgEl('path', { d: 'M' + p.x + ',' + p.y + 'Q' + mx + ',' + my + ' ' + q.x + ',' + q.y, 'class': 'rede-lig' });
          gLig.appendChild(path);
          ligs.push({ de: a.id, para: b, el: path });
        });
      });
      svg.appendChild(gLig);

      var wrap = document.getElementById('rede-wrap');
      var tooltip = document.getElementById('rede-tooltip');
      var gNos = svgEl('g', {});
      var nos = {};

      function linhasArtigo(a) {
        var cita = a.cita.filter(function (b) { return porId[b]; }).length;
        var linhas = [
          { b: a.rot, t: '· ' + nomePais(a.iso2, lang, a.iso3 || '') },
          { t: a.titulo },
          { t: strings.redeTipCita.replace('{n}', fmtInt(cita, lang)) + ' · ' +
               strings.redeTipCitado.replace('{n}', fmtInt(citadoPor[a.id] || 0, lang)) }
        ];
        if (a.ext && a.ext.length) {
          var nomesExt = {};
          ((MAPA.dados && MAPA.dados.externas) || []).forEach(function (e) { nomesExt[e.id] = e.nome; });
          linhas.push({ t: strings.redeTipExt + ' ' + a.ext.map(function (k) { return nomesExt[k] || k; }).join(' · ') });
        }
        if (!a.refs) linhas.push({ t: strings.redeTipSemRefs });
        return linhas;
      }

      /* Destaque das ligações: as dos cartões fixados e, por cima, a do ponto
         sob o cursor. */
      function aplicarFoco(extra) {
        var ids = redePins.slice();
        if (extra && ids.indexOf(extra) < 0) ids.push(extra);
        svg.classList.toggle('is-foco', ids.length > 0);
        ligs.forEach(function (l) {
          l.el.classList.toggle('cita', ids.indexOf(l.de) >= 0);
          l.el.classList.toggle('citado', ids.indexOf(l.para) >= 0);
        });
        arts.forEach(function (a) {
          nos[a.id].c.classList.toggle('foco', ids.indexOf(a.id) >= 0);
        });
      }

      /* Cartões fixados (Kiê, 2026-10-17): clicar num ponto deixa o cartão
         aberto junto do ponto, com um botão para o desfixar; podem ficar
         vários abertos. Cada cartão procura, perto do seu ponto, um lugar
         dentro do quadro que não tape os já fixados (abaixo ou acima, à
         direita ou à esquerda); sem lugar livre, desce até deixar de tocar. */
      function posicionarPins() {
        var espaco = wrap.querySelector('.rede-pin-espaco');
        if (!espaco) {
          espaco = document.createElement('div');
          espaco.className = 'rede-pin-espaco';
          wrap.appendChild(espaco);
        }
        var box = wrap.getBoundingClientRect();
        var altura = box.height - espaco.offsetHeight;
        var ocupados = [];
        function toca(l, t, w, h) {
          return ocupados.some(function (o) {
            return l < o.l + o.w + 4 && l + w + 4 > o.l && t < o.t + o.h + 4 && t + h + 4 > o.t;
          });
        }
        redePins.forEach(function (id) {
          var pin = redePinEls[id];
          if (!pin || !nos[id]) return;
          var r = nos[id].c.getBoundingClientRect();
          var relX = r.left + r.width / 2 - box.left;
          var relY = r.top + r.height / 2 - box.top;
          var tw = pin.offsetWidth, th = pin.offsetHeight;
          var lefts = [relX + 12, relX - tw - 12].map(function (l) {
            return Math.min(Math.max(0, l), Math.max(0, box.width - tw));
          });
          var tops = [relY + 10, relY - th - 10];
          ocupados.forEach(function (o) { tops.push(o.t + o.h + 6, o.t - th - 6); });
          tops.sort(function (a, b) { return Math.abs(a - relY) - Math.abs(b - relY); });
          var achou = null;
          tops.some(function (t) {
            if (t < 0 || t + th > altura) return false;
            return lefts.some(function (l) {
              if (toca(l, t, tw, th)) return false;
              achou = { l: l, t: t };
              return true;
            });
          });
          if (!achou) {
            var fundo = relY + 10;
            if (toca(lefts[0], fundo, tw, th)) {
              ocupados.forEach(function (o) { fundo = Math.max(fundo, o.t + o.h + 6); });
            }
            achou = { l: lefts[0], t: fundo };
          }
          pin.style.left = achou.l + 'px';
          pin.style.top = achou.t + 'px';
          ocupados.push({ l: achou.l, t: achou.t, w: tw, h: th });
        });
        /* cartões que não cabem no quadro alargam-no para baixo, em vez de
           taparem a secção seguinte */
        var fundo = 0;
        ocupados.forEach(function (o) { fundo = Math.max(fundo, o.t + o.h); });
        espaco.style.height = Math.max(0, fundo + 12 - altura) + 'px';
      }

      function desfixar(id) {
        var i = redePins.indexOf(id);
        if (i >= 0) redePins.splice(i, 1);
        if (redePinEls[id]) redePinEls[id].remove();
        delete redePinEls[id];
        aplicarFoco(null);
        posicionarPins();
      }

      function criarPin(id) {
        var a = porId[id];
        var pin = document.createElement('div');
        pin.className = 'scatter-tooltip is-visible rede-pin';
        pin.setAttribute('data-id', id);
        var txt = document.createElement('div');
        tooltipLinhas(txt, linhasArtigo(a));
        var x = document.createElement('button');
        x.type = 'button';
        x.className = 'rede-pin-x';
        x.textContent = '×';
        x.setAttribute('aria-label', strings.redePinFechar + ': ' + a.rot);
        x.setAttribute('title', strings.redePinFechar);
        x.addEventListener('click', function () { desfixar(id); });
        pin.appendChild(x);
        pin.appendChild(txt);
        wrap.appendChild(pin);
        redePinEls[id] = pin;
      }

      function alternarPin(id) {
        if (redePins.indexOf(id) >= 0) { desfixar(id); return; }
        redePins.push(id);
        criarPin(id);
        tooltip.classList.remove('is-visible');
        aplicarFoco(null);
        posicionarPins();
      }

      arts.forEach(function (a) {
        var p = pos[a.id];
        var c = svgEl('circle', { cx: p.x, cy: p.y, r: 3.6, 'class': 'rede-no' + (a.meta ? ' meta' : '') + (a.refs ? '' : ' sem-refs') });
        var hit = svgEl('circle', { cx: p.x, cy: p.y, r: 6, 'class': 'rede-hit' });
        nos[a.id] = { c: c };
        hit.addEventListener('mousemove', function (ev) {
          aplicarFoco(a.id);
          if (redePins.indexOf(a.id) >= 0) { tooltip.classList.remove('is-visible'); return; }
          tooltipLinhas(tooltip, linhasArtigo(a));
          tooltip.classList.add('is-visible');
          positionTooltip(tooltip, wrap, ev);
        });
        hit.addEventListener('mouseleave', function () {
          aplicarFoco(null);
          tooltip.classList.remove('is-visible');
        });
        hit.addEventListener('click', function () { alternarPin(a.id); });
        gNos.appendChild(c);
        gNos.appendChild(hit);
      });
      svg.appendChild(gNos);

      /* Ao redesenhar (língua, universo) os cartões são refeitos: ficam os dos
         artigos que continuam no universo. */
      wrap.querySelectorAll('.rede-pin').forEach(function (el) { el.remove(); });
      redePinEls = {};
      redePins = redePins.filter(function (id) { return porId[id]; });
      redePins.forEach(criarPin);
      aplicarFoco(null);
      posicionarPins();
      redePosicionar = posicionarPins;
      if (!redeOuvintes) {
        redeOuvintes = true;
        window.addEventListener('resize', function () { redePosicionar(); });
        var sc = wrap.querySelector('.rede-scroll');
        if (sc) sc.addEventListener('scroll', function () { redePosicionar(); });
      }

      var nSem = arts.filter(function (a) { return !a.refs; }).length;
      document.getElementById('rede-resumo').textContent = strings.redeResumo
        .replace('{n}', fmtInt(arts.length, lang)).replace('{l}', fmtInt(ligs.length, lang))
        .replace('{s}', fmtInt(nSem, lang));
      var leg = document.getElementById('rede-legend');
      leg.textContent = '';
      [['meta', strings.redeLegMeta], ['', strings.redeLegOutro], ['lig', strings.redeLegLig]].forEach(function (it) {
        if (it[0] === '' && universo === 'meta') return;
        var item = document.createElement('span');
        item.className = 'mapa-legend-item';
        var sw = document.createElement('span');
        sw.className = it[0] === 'lig' ? 'rede-sw-lig' : 'rede-sw-no' + (it[0] ? ' meta' : '');
        item.appendChild(sw);
        item.appendChild(document.createTextNode(it[1]));
        leg.appendChild(item);
      });
    });
  }

  /* -------------------------------------------------------------- boot */

  /* F63/F75: transporte até a obra (A4) por volume total da obra × distância.
     O volume é dividido em viagens de carga máxima (a última pode ir parcial, mas
     emite como cheia): L = viagens × carga / volume (×2 com a volta). Os números
     «ao vivo» seguem os filtros do topo; o modelo vem de A4MODELO.curva, um ajuste
     por km-equivalente de betoneira ×1 (e = fator × SIDAC/0,10 × km × L), sempre
     no estrato principal, sem desconto (exportar_a4_site.R, F75). */
  var A4_MODOS = ['betoneira', 'truck_3e', 'carreta_4e', 'carreta_5e'];
  var a4State = { km: 1, vol: 100, modo: 'betoneira', fac: 1, prov: false, volta: false, z: 'ci' };
  var a4Plot = { visto: false, pedido: false, chave: null };
  var A4_VOLS = (function () {
    var v = [];
    for (var i = 0; i <= 90; i++) v.push(Math.round(10 * Math.pow(100, i / 90) * 10) / 10);
    return v;
  })();
  var A4_DISTS = (function () { var d = []; for (var k = 0; k <= 300; k += 10) d.push(k); return d; })();

  function a4Fmt(v, dec, lang) {
    var s = v.toFixed(dec);
    return lang === 'EN' ? s : s.replace('.', ',');
  }
  function a4Rho() { return ((A4MODELO && A4MODELO.massa_premissa_kg_m3) || 2400) / 1000; }
  // carga por viagem em m³: capacidade do SIDAC em t a 2.400 kg/m³ (e o volume do tambor, se menor)
  function a4Carga(modo) {
    var m = A4MODELO.modos[modo];
    var q = m.capacidade_t / a4Rho();
    if (m.capacidade_m3) q = Math.min(q, m.capacidade_m3);
    return q;
  }
  function a4Viagens(vol, modo) { return Math.max(1, Math.ceil(vol / a4Carga(modo) - 1e-9)); }
  function a4L(vol, modo, volta) { return a4Viagens(vol, modo) * a4Carga(modo) / vol * (volta ? 2 : 1); }
  function a4E(st, vol, km) {
    var m = A4MODELO.modos[st.modo], b = A4MODELO.modos.betoneira;
    return st.fac * (m.co2_kg_tkm / b.co2_kg_tkm) * km * a4L(vol, st.modo, st.volta);
  }
  // μ e IC95 da curva do modelo; entre dois km-equivalentes inteiros, interpolação linear
  function a4Mu(e, prov) {
    if (!A4MODELO || !A4MODELO.curva) return null;
    var c = A4MODELO.curva[prov ? 'sim_provavel' : 'sim'];
    var emax = c[0].length - 1;
    if (!(e >= 0) || e > emax) return null;
    var i = Math.floor(e), t = e - i, j = Math.min(i + 1, emax);
    return [0, 1, 2].map(function (k) { return c[k][i] + t * (c[k][j] - c[k][i]); });
  }
  // A4 total da obra, t CO₂-eq: viagens × carga cheia × fator SIDAC × km (× 2 com a volta)
  function a4Total(st, vol, km) {
    var m = A4MODELO.modos[st.modo];
    return st.fac * m.co2_kg_tkm * a4Viagens(vol, st.modo) * a4Carga(st.modo) * a4Rho() * km *
      (st.volta ? 2 : 1) / 1000;
  }
  function a4Z(st, vol, km) {
    if (st.z === 'total') return a4Total(st, vol, km);
    var m = a4Mu(a4E(st, vol, km), st.prov);
    return m ? m[0] : null;
  }

  function renderA4(strings, lang) {
    if (!document.getElementById('a4-section') || !A4MODELO || !A4MODELO.curva) return;
    var st = a4State;
    var mi = A4_MODOS.indexOf(st.modo);
    document.getElementById('a4-km-out').textContent = st.km + ' km';
    document.getElementById('a4-vol-out').textContent = fmtInt(st.vol, lang) + ' m³';
    var L = a4L(st.vol, st.modo, st.volta);

    var ci0 = [], ci1 = [];
    DATA.forEach(function (d, i) {
      if (!(tierVisible[d[3]] && baseMatches(d) && scenarioMatches(d))) return;
      var dd = withScenario(d);
      var fck = dd[0], co2 = dd[1];
      if (!fck || !(co2 / fck > 0)) return;
      var a = A4[i];
      var add = 0;
      if (a && (a[0] === 's' || (st.prov && a[0] === 'p'))) add = st.fac * (a[1 + mi] || 0) * st.km * L;
      ci0.push(co2 / fck);
      ci1.push((co2 + add) / fck);
    });
    var m0 = median(ci0), m1 = median(ci1);
    var n = a4Viagens(st.vol, st.modo);
    var total = a4Total(st, st.vol, st.km);
    document.getElementById('a4-kpi-viagens').textContent = fmtInt(n, lang) + ' · ' + a4Fmt(st.vol / n, 1, lang);
    document.getElementById('a4-kpi-total').textContent = a4Fmt(total, total < 10 ? 2 : 1, lang);
    document.getElementById('a4-kpi-a4').textContent = a4Fmt(total * 1000 / st.vol, 1, lang);
    document.getElementById('a4-kpi-ci').textContent = (m0 === null || m1 === null) ? '—'
      : a4Fmt(m0, 2, lang) + ' → ' + a4Fmt(m1, 2, lang);

    var mod = a4Mu(a4E(st, st.vol, st.km), st.prov);
    var ref = A4MODELO.referencia;
    var muEl = document.getElementById('a4-kpi-mu');
    var difEl = document.getElementById('a4-kpi-dif');
    if (mod && ref) {
      muEl.textContent = a4Fmt(mod[0], 2, lang);
      var icEl = document.createElement('span');
      icEl.className = 'a4-ic';
      icEl.textContent = '[' + a4Fmt(mod[1], 2, lang) + '–' + a4Fmt(mod[2], 2, lang) + ']';
      muEl.appendChild(icEl);
      var dif = 100 * (mod[0] / ref[0] - 1);
      difEl.textContent = (dif >= 0 ? '+' : '') + a4Fmt(dif, 1, lang) + ' %';
    } else {
      muEl.textContent = '—';
      difEl.textContent = '—';
    }

    var cargas = A4_MODOS.map(function (m) { return strings['a4Modo_' + m] + ' ' + a4Fmt(a4Carga(m), 1, lang); }).join(', ');
    document.getElementById('a4-nota').textContent = ref
      ? strings.a4Nota.replace('{k}', fmtInt(A4MODELO.k, lang)).replace('{estudos}', A4MODELO.estudos)
          .replace('{ref}', a4Fmt(ref[0], 2, lang) + ' [' + a4Fmt(ref[1], 2, lang) + '–' + a4Fmt(ref[2], 2, lang) + ']')
          .replace('{cargas}', cargas).replace('{emax}', fmtInt(A4MODELO.e_max, lang))
      : strings.a4SemModelo;

    a4DrawPlot(strings, lang);
  }

  function a4Css(name, fallback) {
    var v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
    return v || fallback;
  }
  function a4TemWebgl() {
    try {
      var c = document.createElement('canvas');
      return !!(c.getContext('webgl') || c.getContext('experimental-webgl'));
    } catch (e) { return false; }
  }

  // superfície 3D (Plotly gl3d, carregado só quando a secção aparece no ecrã)
  function a4DrawPlot(strings, lang) {
    var el = document.getElementById('a4-plot3d');
    var msg = document.getElementById('a4-plot-msg');
    if (!el || !a4Plot.visto) return;
    if (!window.Plotly) {
      if (a4Plot.pedido) return;
      if (!a4TemWebgl()) { msg.textContent = strings.a4SemWebgl; return; }
      a4Plot.pedido = true;
      msg.textContent = strings.a4Carregando;
      var sc = document.createElement('script');
      sc.src = '/assets/vendor/plotly-gl3d-2.35.2.min.js';
      sc.async = true;
      sc.onload = function () { renderA4(i18n.strings(), i18n.current()); };
      sc.onerror = function () { msg.textContent = strings.a4SemWebgl; };
      document.head.appendChild(sc);
      return;
    }
    var st = a4State;
    var zp = a4Z(st, st.vol, st.km);
    var ink = a4Css('--ink', '#0f1410'), muted = a4Css('--ink-50', '#6b6f6c'), line = a4Css('--line', '#dddddd');
    var chave = [st.modo, st.fac, st.prov, st.volta, st.z, lang, ink].join('|');
    if (chave === a4Plot.chave) {
      Plotly.restyle(el, { x: [[st.vol]], y: [[st.km]], z: [[zp]] }, [1]);
      return;
    }
    a4Plot.chave = chave;
    var ztit = st.z === 'total' ? strings.a4EixoZtotal : strings.a4EixoZci;
    var zs = A4_DISTS.map(function (d) { return A4_VOLS.map(function (v) { return a4Z(st, v, d); }); });
    var surf = {
      type: 'surface', x: A4_VOLS, y: A4_DISTS, z: zs,
      colorscale: [[0, '#dbe9dd'], [0.35, '#9cc7a4'], [0.7, '#3f8a55'], [1, '#14472a']],
      showscale: true,
      colorbar: { thickness: 10, len: 0.6, outlinewidth: 0, tickfont: { size: 10, color: muted } },
      contours: { z: { show: true, usecolormap: true, project: { z: true }, width: 1 } },
      lighting: { ambient: 0.8, diffuse: 0.5, specular: 0.1, roughness: 0.9 },
      hovertemplate: strings.a4EixoVol + ': %{x:,.0f}<br>' + strings.a4EixoDist + ': %{y}<br>' +
        ztit + ': %{z:,.2f}<extra></extra>'
    };
    var ponto = {
      type: 'scatter3d', mode: 'markers', x: [st.vol], y: [st.km], z: [zp],
      marker: { size: 5, color: ink }, hoverinfo: 'skip', showlegend: false
    };
    function eixo(t, extra) {
      var a = {
        title: { text: t, font: { size: 11, color: muted } }, tickfont: { size: 10, color: muted },
        gridcolor: line, zerolinecolor: line, showbackground: false, color: muted
      };
      if (extra) Object.keys(extra).forEach(function (k) { a[k] = extra[k]; });
      return a;
    }
    var cam = (el._fullLayout && el._fullLayout.scene && el._fullLayout.scene.camera) || { eye: { x: -1.55, y: -1.6, z: 0.85 } };
    var layout = {
      margin: { l: 0, r: 0, t: 0, b: 0 }, paper_bgcolor: 'rgba(0,0,0,0)',
      separators: lang === 'EN' ? '.,' : ',.',
      font: { family: 'JetBrains Mono, monospace', color: ink },
      scene: {
        xaxis: eixo(strings.a4EixoVol, { type: 'log' }), yaxis: eixo(strings.a4EixoDist), zaxis: eixo(ztit),
        camera: cam, aspectmode: 'manual', aspectratio: { x: 1.2, y: 1.2, z: 0.75 }
      }
    };
    Plotly.react(el, [surf, ponto], layout, { displayModeBar: false, responsive: true });
    el.setAttribute('aria-label', ztit + ' × ' + strings.a4EixoVol + ' × ' + strings.a4EixoDist);
    msg.textContent = '';
  }

  function renderAll(strings, lang) {
    renderKPIs(lang);
    renderBaseCounts(lang);
    renderTierCounts(lang);
    renderScatterDesc(strings, lang);
    renderFunnelTrap(strings, lang);
    renderFunnel(strings, lang);
    renderScatter(strings);
    renderLegend(strings);
    renderForest(strings);
    renderA4(strings, lang);
    renderUnitChart(strings);
    renderMapa(strings, lang);
    renderRede(strings, lang);
  }

  var themeCtl = null;

  var i18n = window.KLI18n.init({
    copy: COPY,
    select: document.getElementById('lang-select'),
    onChange: function (lang, strings) {
      // No telemóvel o rótulo do botão do banco de dados esconde-se e fica só
      // o ícone -- o nome acessível passa a vir do aria-label.
      var dbLink = document.getElementById('db-link');
      dbLink.setAttribute('aria-label', strings.navDb);
      dbLink.setAttribute('title', strings.navDb);
      var prismaLink = document.getElementById('prisma-link');
      prismaLink.setAttribute('aria-label', strings.navPrisma);
      prismaLink.setAttribute('title', strings.navPrisma);
      [['base-info-btn', strings.baseInfoLabel], ['co2-info-btn', strings.co2InfoLabel]].forEach(function (b) {
        var btn = document.getElementById(b[0]);
        btn.setAttribute('aria-label', b[1]);
        btn.setAttribute('title', b[1]);
      });
      renderAll(strings, lang);
      if (themeCtl) themeCtl.sync();
    }
  });

  /* Botões (i) da barra de filtros (Kiê, 2026-10-16): cada um abre a nota do
     seu filtro por baixo da barra; só uma fica aberta de cada vez. */
  var infoBtns = ['base-info-btn', 'co2-info-btn'].map(function (id) { return document.getElementById(id); });
  function fecharInfo(excepto) {
    infoBtns.forEach(function (b) {
      if (b === excepto) return;
      b.setAttribute('aria-expanded', 'false');
      document.getElementById(b.getAttribute('aria-controls')).hidden = true;
    });
  }
  infoBtns.forEach(function (btn) {
    btn.addEventListener('click', function (e) {
      e.stopPropagation();
      var aberto = btn.getAttribute('aria-expanded') !== 'true';
      fecharInfo(btn);
      btn.setAttribute('aria-expanded', aberto ? 'true' : 'false');
      document.getElementById(btn.getAttribute('aria-controls')).hidden = !aberto;
    });
  });
  document.addEventListener('click', function (e) {
    if (!e.target.closest('.filter-info-pop')) fecharInfo(null);
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') fecharInfo(null);
  });

  /* Filtro da base do ligante: dois radios fixos no HTML. A escolha fica
     guardada no navegador (e pode vir no URL: ?base=portland). */
  ['todos', 'portland'].forEach(function (base) {
    var radio = document.getElementById('base-radio-' + base);
    radio.checked = baseFilter === base;
    radio.addEventListener('change', function () {
      if (!radio.checked) return;
      baseFilter = base;
      try { window.localStorage.setItem(BASE_KEY, base); } catch (e) {}
      renderAll(i18n.strings(), i18n.current());
    });
  });

  /* Indicador do forest por família: ci / ci_t (?forest=cit no URL). */
  METRICS.forEach(function (m) {
    var radio = document.getElementById('forest-radio-' + m);
    radio.checked = forestMetric === m;
    radio.addEventListener('change', function () {
      if (!radio.checked) return;
      forestMetric = m;
      try { window.localStorage.setItem(FOREST_KEY, m); } catch (e) {}
      renderForest(i18n.strings());
    });
  });

  /* F63/F75: controlos do A4 (volume, distância, veículo, fator, volta, prováveis, eixo vertical). */
  (function () {
    var km = document.getElementById('a4-km');
    if (!km) return;
    function redraw() { renderA4(i18n.strings(), i18n.current()); }
    var vol = document.getElementById('a4-vol');
    km.addEventListener('input', function () { a4State.km = Number(km.value); redraw(); });
    vol.addEventListener('input', function () { a4State.vol = Number(vol.value); redraw(); });
    [['a4-modo', 'modo', String], ['a4-fac', 'fac', Number], ['a4-z', 'z', String]].forEach(function (g) {
      document.querySelectorAll('input[name="' + g[0] + '"]').forEach(function (r) {
        r.addEventListener('change', function () { if (r.checked) { a4State[g[1]] = g[2](r.value); redraw(); } });
      });
    });
    ['prov', 'volta'].forEach(function (k) {
      var cb = document.getElementById('a4-' + k);
      cb.addEventListener('change', function () { a4State[k] = cb.checked; redraw(); });
    });
    var el = document.getElementById('a4-plot3d');
    function abre() { a4Plot.visto = true; redraw(); }
    if (!('IntersectionObserver' in window)) { abre(); return; }
    var io = new IntersectionObserver(function (es) {
      if (es.some(function (e) { return e.isIntersecting; })) { io.disconnect(); abre(); }
    }, { rootMargin: '300px' });
    io.observe(el);
  })();

  /* Cenário do CO₂: dois radios fixos no HTML (?co2=com no URL). */
  ['sem', 'com'].forEach(function (sc) {
    var radio = document.getElementById('co2-radio-' + sc);
    radio.checked = co2Scenario === sc;
    radio.addEventListener('change', function () {
      if (!radio.checked) return;
      co2Scenario = sc;
      try { window.localStorage.setItem(CO2_KEY, sc); } catch (e) {}
      renderAll(i18n.strings(), i18n.current());
    });
  });

  /* Os dois checkboxes de estrato ficam fixos no HTML (não são recriados a
     cada render), então os listeners são anexados uma vez só, aqui. */
  ['p', 's'].forEach(function (tier) {
    var box = document.getElementById('tier-check-' + tier);
    box.addEventListener('change', function () {
      // nunca deixar os dois desligados ao mesmo tempo -- sem isso o forest
      // e a dispersao ficam sem nenhum ponto para desenhar.
      var other = tier === 'p' ? 's' : 'p';
      if (!box.checked && !tierVisible[other]) {
        box.checked = true;
        return;
      }
      tierVisible[tier] = box.checked;
      renderAll(i18n.strings(), i18n.current());
    });
  });

  /* Universo do mapa e da rede de citações: dois grupos de radios (um em cada
     secção) que mexem no mesmo estado. */
  ['mapa', 'rede'].forEach(function (onde) {
    ['todos', 'meta'].forEach(function (u) {
      var radio = document.getElementById('univ-' + onde + '-' + u);
      if (!radio) return;
      radio.addEventListener('change', function () {
        if (!radio.checked) return;
        universo = u;
        try { window.localStorage.setItem(UNIV_KEY, u); } catch (e) {}
        renderMapa(i18n.strings(), i18n.current());
        renderRede(i18n.strings(), i18n.current());
      });
    });
  });

  var toggle = document.getElementById('theme-toggle');
  themeCtl = window.KLTheme.attach(toggle, function (dark) {
    var lang = i18n ? i18n.current() : 'PT';
    var labels = {
      PT: { toDark: 'Modo escuro', toLight: 'Modo claro' },
      EN: { toDark: 'Dark mode', toLight: 'Light mode' },
      ZH: { toDark: '深色模式', toLight: '浅色模式' }
    }[lang];
    var label = dark ? labels.toLight : labels.toDark;
    toggle.setAttribute('aria-label', label);
    toggle.setAttribute('title', label);
  });
})();
