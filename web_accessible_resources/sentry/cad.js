criarBotaoVisualizarOS();
inserirBotaoCopiarAtendimento();
inserirButtonNovosBAs();
verificarNovosBAs();
inserirBotaoQTHs();
inserirButtonDespachosSemCad();
inserirFiltroEquipes();
criarBotaoCancelarDespacho();
ajustarNomeGuarniçãoTabelaGuarnicoesDisponiveis();
inserirAtalhoBoletins();
inserirBotaoDespachosProgramados();
inserirBotaoProgramarDespacho();
monitorarDespachosProgramados()

let tabelaDespachosProgramados;

function criarBotaoVisualizarOS() {
    setInterval(() => {
        if (document.querySelector('#buttonVisualizarOS')) return;
        const titulo = document.querySelector('h2.actual-title');
        const buttonVisualizarOS = document.createElement('button');
        buttonVisualizarOS.setAttribute('class', 'btn btn-xs btn-primary');
        buttonVisualizarOS.setAttribute('id', 'buttonVisualizarOS');
        buttonVisualizarOS.innerHTML = '<b>OS (O)</b>';
        document.querySelector('span.garrisonActionsButton').insertAdjacentElement('beforeEnd', buttonVisualizarOS);
        document.addEventListener("keydown", (e) => {

            if (e.key === "o" && buttonVisualizarOS && !document.querySelector('div[id*=modal][style="display: block;"]')) {
                buttonVisualizarOS.click();
            }

        });
        document.addEventListener("mousedown", (e) => {

            const modal = document.querySelector("#modalOS .modal-content");

            if (!modal.contains(e.target)) {

                document.querySelector("#modalOS").style.display = 'none';

                // ou:
                // $("#modalOS").modal("hide");
            }
        });
        buttonVisualizarOS.addEventListener('click', () => {
            document.querySelector('#modalOS').style.display = 'block';
            document.querySelector('#selectOS').dispatchEvent(new Event('input', {
                bubbles: true,
                cancelable: true
            }));
        });
        if (document.querySelector('#modalOS')) return;
        const modal = document.createElement('div');
        modal.setAttribute('class', "modal inmodal");
        modal.setAttribute('id', "modalOS");
        modal.setAttribute('style', "display:none");
        modal.innerHTML = `
        <div class="modal-dialog modal-dialog-centered modal-xl">
            <div class="modal-content">
                <div class="modal-header">
                    <h3 class="modal-title">Ordem de Serviço</h3>
                </div>
                <div class="modal-body">
                    OS: <select id="selectOS"><option>Selecione</option></select>
                    <br><br>
                    <div id="tabela-os"></div>
                    <br><br>
                </div>
                <div class="modal-footer">
                    <button class="btn btn-default" data-mdb-dismiss="modal" aria-label="Close">Ok</button>
                </div>
            </div>
        </div>`
        document.querySelector('body').insertAdjacentElement('beforeEnd', modal);
        const select = document.querySelector('#selectOS');
        criarTabelaOS();

        (async () => {
            const numOSs = await buscarNumerosOSCadastradas();
            if (!numOSs.length) return;
            document.querySelector('#selectOS').innerHTML = '<option>Selecione</option>';
            numOSs.forEach(num => {
                select.innerHTML += `<option value="${num}">${num}</option>`;
            });
            const osSelecionada = localStorage.getItem('osSelecionada');
            if (!osSelecionada || !select.querySelector(`option[value="${osSelecionada}"]`)) return;
            select.querySelector(`option[value="${osSelecionada}"]`).selected = true;
            montarOS(osSelecionada);
        })();

        select.addEventListener('change', async function () {
            await montarOS(this.value);
            localStorage.setItem('osSelecionada', select.value);
        });
        modal.querySelector('button[data-mdb-dismiss="modal"]').addEventListener('click', () => {
            modal.style.display = 'none';
        });
    }, 500);
}

function criarBotaoCancelarDespacho() {
    const intervalInserirBotao = setInterval(() => {
        const botaoCancelarDespacho = document.querySelector('[id*="cancelar-despacho"]');
        if (botaoCancelarDespacho) return;
        const botaoHistorico = document.querySelector('[id*="garrison-history"]')
        if (!botaoHistorico) return;
        const idGuarnicao = botaoHistorico.getAttribute('id').split('-')[2];
        const blocoGuarnicao = document.querySelector(`#garrisonPanel_${idGuarnicao}`);
        const idDespacho = blocoGuarnicao.getAttribute('dispatchid');
        if (!idDespacho) return;



        const novoBotaoCancelarDespacho = botaoHistorico.cloneNode(true);
        novoBotaoCancelarDespacho.setAttribute('id', novoBotaoCancelarDespacho.getAttribute('id').replace('garrison-history', 'cancelar-despacho'));
        botaoHistorico.insertAdjacentElement('afterend', novoBotaoCancelarDespacho);
        novoBotaoCancelarDespacho.innerText = 'Cancelar';
        novoBotaoCancelarDespacho.addEventListener('click', async () => {

            const baId = blocoGuarnicao.querySelector('i.fa-file') ? blocoGuarnicao.querySelector('i.fa-file').nextElementSibling.innerText : await gerarBA(idDespacho);
            await cancelarBA(baId);
            await encerrarDespacho(idDespacho);
        });
    }, 1000);
}


let montagemOSAtiva = false;

async function montarOS(numOS) {
    // Impede duas montagens simultâneas.
    if (montagemOSAtiva) return;

    montagemOSAtiva = true;

    try {
        const demandas = await buscarOS(numOS);

        // Busca no máximo 5 atividades programadas simultaneamente.
        const resultadosBrutos = await mapLimit(
            demandas,
            5,
            async demanda => {
                try {
                    const atividadeProgramada =
                        await buscarAtividadeProgramada(demanda.id);

                    return { demanda, atividadeProgramada };
                } catch (erro) {
                    console.error(
                        `Erro ao buscar atividade da demanda ${demanda.id}:`,
                        erro
                    );

                    return null;
                }
            }
        );

        const resultados = resultadosBrutos.filter(
            resultado =>
                resultado?.atividadeProgramada?.schedule
        );

        // Busca no máximo 3 demandas simultaneamente nesta etapa.
        const pesquisaAtendimento = await mapLimit(
            resultados,
            3,
            async ({ atividadeProgramada }) => {
                const schedule = atividadeProgramada.schedule;

                const hoje = new Date()
                    .toISOString()
                    .split("T")[0];

                const dataInicialCrua =
                    schedule.dateUsageMin || hoje;

                const dataFinalCrua =
                    schedule.dateUsageMax || hoje;

                const [anoI, mesI, diaI] =
                    dataInicialCrua.split("-");

                const [anoF, mesF, diaF] =
                    dataFinalCrua.split("-");

                const dataInicialPronta =
                    `${diaI}/${mesI}/${anoI} 00:00`;

                const dataFinalPronta =
                    `${diaF}/${mesF}/${anoF} 23:59`;

                const guarnicoes = await buscarGuarnicoes(
                    dataInicialPronta,
                    dataFinalPronta
                );

                // No máximo 5 consultas de atendimento por demanda.
                const guarnicoesComAtendimento = await mapLimit(
                    guarnicoes,
                    5,
                    async guarnicao => {
                        try {
                            const atividadesProgramadas =
                                await buscarAtendimentoAtividadeProgramada(
                                    guarnicao.garrison_id,
                                    schedule.id
                                );

                            return {
                                ...guarnicao,
                                atividadesProgramadas
                            };
                        } catch (erro) {
                            console.warn(
                                "Erro ao consultar atendimento:",
                                guarnicao.garrison_id,
                                schedule.id,
                                erro
                            );

                            return {
                                ...guarnicao,
                                atividadesProgramadas: []
                            };
                        }
                    }
                );

                const atendimentos =
                    guarnicoesComAtendimento.filter(
                        guarnicao =>
                            guarnicao.atividadesProgramadas.length > 0
                    );

                if (atendimentos[0]?.atividadesProgramadas) {
                    const setores = schedule.groups?.sectors || [];

                    atendimentos[0].atividadesProgramadas[0].area =
                        (setores[0] || "")
                            .replaceAll("Subintendência", "")
                            .replaceAll("Regional", "")
                            .replaceAll(" da", "")
                            .trim();
                }

                return atendimentos;
            }
        );

        const pesquisaPronta = [];

        pesquisaAtendimento.forEach(guarnicoes => {
            guarnicoes.forEach(item => {
                item.atividadesProgramadas.forEach(atividade => {
                    (atividade.activities || []).forEach(act => {
                        pesquisaPronta.push({
                            nome: atividade.name
                                .substring(18)
                                .split("-")[0],
                            area: atividade.area,
                            atividadeId: atividade.id,
                            id: act.dispatchList?.[0]?.dispatchId || "-",
                            local: act.placeDescr,
                            natureza: act.reason,
                            guarnicao: item.garrison_team,
                            inicio: act.startText || "",
                            duracao: act.duration || "",
                            status: act.status
                        });
                    });
                });
            });
        });

        const idsDemandasAssumidas = new Set(
            pesquisaPronta.map(pesquisa => pesquisa.atividadeId)
        );

        resultados.forEach(({ atividadeProgramada }) => {
            const demanda = atividadeProgramada;
            const schedule = demanda.schedule;

            if (idsDemandasAssumidas.has(schedule.id)) return;

            const setores = schedule.groups?.sectors || [];

            (schedule.activities || []).forEach(atv => {
                pesquisaPronta.push({
                    nome: schedule.name.substring(18).split("-")[0],
                    area: (setores[0] || "")
                        .replaceAll("Subintendência", "")
                        .replaceAll("Regional", "")
                        .replaceAll(" da", "")
                        .trim(),
                    atividadeId: schedule.id,
                    id: "-",
                    local: atv.address?.place || atv.address?.street || "",
                    natureza: atv.reason,
                    guarnicao: "?",
                    inicio: atv.hours?.startHour || "",
                    duracao: atv.duration || "",
                    status: "💤 Não assumida"
                });
            });
        });

        const tabela = Tabulator.findTable("#tabela-os")[0];

        if (tabela) {
            tabela.setData(pesquisaPronta);
        }

    } catch (erro) {
        console.error("Erro ao montar a OS:", erro);

    } finally {
        montagemOSAtiva = false;
    }
}

async function mapLimit(itens, limite, callback) {
    const resultados = new Array(itens.length);
    let proximo = 0;

    async function trabalhador() {
        while (true) {
            const indice = proximo++;

            if (indice >= itens.length) return;

            resultados[indice] = await callback(itens[indice], indice);
        }
    }

    const quantidade = Math.min(limite, itens.length);

    await Promise.all(
        Array.from({ length: quantidade }, () => trabalhador())
    );

    return resultados;
}

function criarTabelaOS() {
    const tabela = new Tabulator("#tabela-os", {
        persistentConfig: true,

        persistence: {
            columns: true,      // ordem, largura e visibilidade
            filter: true,       // filtros
            sort: true,         // ordenação
            headerFilter: true  // filtros do cabeçalho
        },

        layout: "fitColumns",

        rowFormatter: function (row) {

            const data = row.getData();

            const element = row.getElement();

            if (data.status === "done") {
                row.getElement().style.backgroundColor = "#e8fff0";
            }

            if (data.status === "inProgress") {
                row.getElement().style.backgroundColor = "#fff8e1";
            }

            if (data.status === "todo") {
                row.getElement().style.backgroundColor = "#ffeaea";
            }

            if (data.status === "notDone") {
                row.getElement().style.backgroundColor = "#df6060";
                row.getElement().style.color = 'white';
            }

            row.getElement().style.cursor = "pointer";

            element.addEventListener("click", () => {
                const data = row.getData();

                if (data.id == '-') return;

                window.open(
                    `https://sentry.procempa.com.br/web/reports/dispatch_info?id=${data.id}`,
                    "_blank"
                );
            });
        },

        initialSort: [
            {
                column: "inicio",
                dir: "asc"
            }
        ],

        columnDefaults: {
            tooltip: function (e, cell) {
                const el = cell.getElement();
                if (el.scrollWidth > el.clientWidth) {
                    return cell.getValue();
                }

                return null;
            }
        },

        columns: [
            {
                title: "Título",
                field: "nome",
                widthGrow: 2,
                headerFilter: "input"
            },
            {
                title: "Área",
                field: "area",
                widthGrow: 2,
                headerFilter: "list",
                headerFilterParams: {
                    valuesLookup: true, // busca valores únicos da coluna
                    multiselect: true,
                    clearable: true
                },
                headerFilterFunc: function (headerValue, rowValue) {
                    if (!headerValue || headerValue.length === 0) {
                        return true;
                    }

                    return headerValue.includes(rowValue);
                }
            },
            {
                title: "Local",
                field: "local",
                widthGrow: 2,
                headerFilter: "input"
            },
            {
                title: "Natureza",
                field: "natureza",
                headerFilter: "input"
            },
            {
                title: "Início",
                field: "inicio",
                hozAlign: "center",
                widthGrow: 1.2,
                headerFilter: "input"
            },
            {
                title: "Guarnição",
                field: "guarnicao",
                hozAlign: "center",
                headerFilter: "input"
            },
            {
                title: "Duração",
                field: "duracao",
                hozAlign: "center",
                headerFilter: "input"
            },
            {
                title: "Status",
                field: "status",
                hozAlign: "center",
                headerFilter: "list",
                headerFilterParams: {
                    values: {
                        "": "Todos",
                        done: "Concluído",
                        todo: "Pendente",
                        inProgress: "Em andamento",
                        "💤 Não assumida": "Não assumida"
                    }
                },
                formatter: function (cell) {

                    const valor = cell.getValue();

                    if (valor === "done") {
                        return "✅ Concluído";
                    }

                    if (valor === "inProgress") {
                        return "🟡 Em andamento";
                    }

                    if (valor === "notDone") {
                        return "🤦‍♂️ Não realizada";
                    }

                    if (valor == "💤 Não assumida") return valor;

                    return "❌ Pendente";
                }
            }
        ]
    });
}

async function buscarNumerosOSCadastradas() {
    const response = await fetch(
        "https://sentry.procempa.com.br/despacho/schedule-garrison/list",
        {
            method: "POST",
            credentials: "include",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                filter: [
                    {
                        field: "name",
                        type: "like",
                        value: "OS n.º "
                    },
                    {
                        field: "status",
                        type: "=",
                        value: "Ativo"
                    }
                ]
            })
        }
    );

    if (!response) return [];

    const data = await response.json();

    if (!data.data.length) return [];

    const numerosOS = data.data.map(atividade => atividade.name.match(/OS n\.º\s+(\d+\/\d+)/)?.[1]);
    const numerosOsArr = [...new Set(numerosOS)].slice(0, 4);

    return numerosOsArr;
}

async function buscarGuarnicoes(dataInicial, dataFinal, somenteAbertas = false) {
    const response = await fetch(
        "https://sentry.procempa.com.br/despacho/garrison/list",
        {
            method: "POST",
            credentials: "include",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                filter: [
                    {
                        field: "garrison_start",
                        type: "keywords",
                        value: {
                            dtStart: dataInicial,
                            dtEnd: dataFinal
                        }
                    }
                ]
            })
        }
    );

    if (!response) return [];

    const data = await response.json();

    if (!data.data.length) return [];

    if (somenteAbertas) {
        return data.data.filter(
            (guarnicao) => guarnicao.garrison_finalized === "Não" && !guarnicao.garrison_end
        );
    }

    return data.data
}

async function buscarAtendimentoAtividadeProgramada(guarnicaoId, atividadeId) {
    const response = await fetch(
        `https://sentry.procempa.com.br/despacho/garrison/getGarrisonSchedule/${guarnicaoId}`,
        {
            method: "GET",
            credentials: "include"
        }
    );

    if (!response) return false;

    const data = await response.json();
    const atendimentosDaAtividade = data.filter(atividade => atividade.id == atividadeId);
    return atendimentosDaAtividade;
}

function inserirBotaoCopiarAtendimento() {
    setInterval(() => {
        const buttonMapaAtendimento = document.querySelector('button[id*="gisEventAttendance"]');
        if (!buttonMapaAtendimento) return;

        const buttonCopiarParaWhatsAppMenu = document.querySelector('#buttonCopiarParaWhatsAppMenu');
        if (buttonCopiarParaWhatsAppMenu) return;

        const id = buttonMapaAtendimento.getAttribute('id').split('-')[1];
        buttonMapaAtendimento.insertAdjacentHTML('beforeBegin', `
        <button type="button" class="btn btn-primary btn-xs dash-info-edit" id="buttonCopiarParaWhatsAppMenu" onclick="copiarAtendimentoParaWhatsApp(${id})">
            <i class="fa fa-copy"></i>
        </button>`);
    }, 1000);
}

function inserirBotaoQTHs() {
    setInterval(() => {
        const buttonAjuda = document.querySelector('button[data-mdb-target="#garrison-help"]');
        if (!buttonAjuda) return;

        const buttonVerQTHs = document.querySelector('#buttonVerQTHs');
        if (buttonVerQTHs) return;

        buttonAjuda.insertAdjacentHTML('beforeBegin', `
        <button type="button" class="btn btn-xs btn-help-cards" id="buttonVerQTHs" onclick="verQTHS()" title="QTHs">
            <i class="fa fa-map-pin"></i>
        </button>`);

        buttonAjuda.parentNode.setAttribute('style', 'display: inline-flex;align-items: center;gap: 4px;width: fit-content');
    }, 1000);
}

async function verQTHS() {
    const modalQTH = document.querySelector('#modalQTH');
    if (!modalQTH) {
        const qths = await baixarQTHs();
        if (!qths) return;
        inserirModalQTHs(qths);


        criarTabelaQth(qths);
    }
    document.querySelector('#modalQTH').style.display = 'block';
}

function inserirModalQTHs(qths) {
    if (document.querySelector('#modalQTH')) return;
    const modal = document.createElement('div');
    modal.setAttribute('class', "modal inmodal");
    modal.setAttribute('id', "modalQTH");
    modal.setAttribute('style', "display:none");
    modal.innerHTML = `
        <div class="modal-dialog modal-dialog-centered modal-xl modal-dialog-scrollable">
            <div class="modal-content">
                <div class="modal-header">
                    <h3 class="modal-title">Setores</h3>
                </div>
                <div class="modal-body">
                    <div id="tabela-qth"></div>
                    <br><br>
                </div>
                <div class="modal-footer">
                    <button class="btn btn-default" data-mdb-dismiss="modal" aria-label="Close">Ok</button>
                    <button id="baixarQTHsButton" class="btn btn-default" aria-label="Baixar">Baixar</button>
                    <button id="subirQTHsButton" class="btn btn-default" aria-label="Atualizar CAD">Atualizar CAD</button>
                </div>
            </div>
        </div>`
    document.querySelector('body').insertAdjacentElement('beforeEnd', modal);
    document.addEventListener("mousedown", (e) => {
        const modal = document.querySelector("#modalQTH .modal-content");
        if (!modal.contains(e.target)) {
            document.querySelector("#modalQTH").style.display = 'none';
        }
    });
    modal.querySelector('button[data-mdb-dismiss="modal"]').addEventListener('click', () => {
        modal.style.display = 'none';
    });
    modal.querySelector('#baixarQTHsButton').addEventListener('click', () => {
        baixarCSV(qths);
    });
    modal.querySelector('#subirQTHsButton').addEventListener('click', () => {
        atualizarQTHsCAD(qths, modal.querySelector('#subirQTHsButton'));
    });

}

function baixarCSV(jsonData, filename = "dados.csv") {
    if (!jsonData || !jsonData.length) {
        console.warn("Nenhum dado encontrado para exportar.");
        return;
    }

    const headers = Object.keys(jsonData[0]);
    const csvRows = [];

    // Cabeçalho
    csvRows.push(headers.join(";"));

    // Dados
    for (const row of jsonData) {
        const values = headers.map(header => {
            let val = row[header] === null || row[header] === undefined ? "" : row[header];

            // Se for número (como lat/lng -29.99387), converte para string
            if (typeof val === "number") {
                val = String(val);
            } else {
                val = String(val);
            }

            // Se for um valor numérico com ponto decimal (ex: -29.99387 ou -51.22184),
            // troca o ponto por vírgula para o Excel do Brasil não inventar pontos de milhar
            if (/^-?\d+\.\d+$/.test(val.trim())) {
                val = val.trim().replace(".", ",");
            }

            // Escapa aspas duplas
            val = val.replace(/"/g, '""');

            // Envolve em aspas apenas se contiver ponto e vírgula ou quebras de linha
            if (val.includes(";") || val.includes('"') || val.includes("\n") || val.includes("\r")) {
                val = `"${val}"`;
            }

            return val;
        });

        csvRows.push(values.join(";"));
    }

    const csvString = csvRows.join("\r\n");

    // UTF-8 BOM para abrir com acentuação correta no Excel
    const blob = new Blob(["\uFEFF" + csvString], { type: "text/csv;charset=utf-8;" });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", filename);
    link.style.visibility = "hidden";

    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    URL.revokeObjectURL(url);
}

function atualizarQTHsCAD(qths, button) {
    const a = {
        "id": 936,
        "city": "PORTO ALEGRE",
        "state": "RS",
        "neighborhood": "LAGEADO",
        "number": null,
        "street": "R. F",
        "name": "5017 APP OSCAR FERREIRA",
        "type": "TERRENO BALDIO",
        "zipcode": "91780-069",
        "complement": null,
        "latitude": "-30.191837",
        "longitude": "-51.152185",
        "attach_id": null,
        "cnpj": null,
        "phone": null,
        "contact": null,
        "status": true,
        "citystate": "PORTO ALEGRE - RS"
    }
    const qthsString = qths.map(qth => `${qth.id}-()-${qth.name}-()-${qth.type || ''}-()--()-${qth.street || ''} ${qth.number || ''} - ${qth.neighborhood || ''} - ${qth.citystate || ''}-()-Patrulhamento Preventivo`).join('-++-');
    window.postMessage({ type: "atualizar_qths", data: qthsString }, "*");
    window.addEventListener("message", event => {

        if (event.data?.type === "qthsAtualizados") {
            const textoBotaoOriginal = button.innerText;
            button.innerText = 'Atualizado';
            setTimeout(() => {
                button.innerText = textoBotaoOriginal;
            }, 3000);
        }

    });
}

function criarTabelaQth(qths) {
    const tabela = new Tabulator("#tabela-qth", {
        maxHeight: "500px",
        data: qths,
        persistentConfig: true,
        pagination: "local",
        locale: "pt-br",
        // 2. Personaliza ou traduz os termos da tabela
        langs: {
            "pt-br": {
                "pagination": {
                    "page_size": "Mostrar",             // Rótulo do seletor de quantidade (ex: "Mostrar 10")
                    "page_title": "Ir para a página",    // Tooltip dos números das páginas
                    "first": "Primeira",                 // Botão Primeira Página
                    "first_title": "Primeira Página",    // Tooltip do botão Primeira
                    "last": "Última",                    // Botão Última Página
                    "last_title": "Última Página",       // Tooltip do botão Última
                    "prev": "Anterior",                  // Botão Página Anterior
                    "prev_title": "Página Anterior",     // Tooltip do botão Anterior
                    "next": "Próxima",                   // Botão Próxima Página
                    "next_title": "Próxima Página",      // Tooltip do botão Próxima
                    "all": "Todos",                      // Texto para a opção 'true' do selector
                }
            }
        },

        // 2. Define a quantidade de itens por página
        paginationSize: 10,

        // 3. (Opcional) Adiciona o seletor para o usuário escolher o tamanho (ex: 5, 10, 20, 50)
        paginationSizeSelector: [5, 10, 20, 50, true], // 'true' adiciona a opção "Todos"

        // 4. (Opcional) Define quantas páginas são mostradas nos botões do rodapé
        paginationButtonCount: 5,

        persistence: {
            columns: true,      // ordem, largura e visibilidade
            filter: true,       // filtros
            sort: true,         // ordenação
            headerFilter: true  // filtros do cabeçalho
        },

        layout: "fitColumns",

        rowFormatter: function (row) {

            const data = row.getData();

            const element = row.getElement();

            row.getElement().style.cursor = "pointer";

            element.addEventListener("click", () => {
                const data = row.getData();

                if (data.id == '-') return;

                if (event.ctrlKey) {
                    window.open(
                        `https://sentry.procempa.com.br/web/place/${data.id}/edit`,
                        "_blank"
                    );
                    return;
                }

                window.open(
                    `https://www.google.com/maps/d/u/0/viewer?mid=1bfLD9QS9_oIRo5AXkl9IaIpvcfDkiAw&ll=${data.latitude}%2C${data.longitude}&z=20`,
                    "_blank"
                );
            });
        },

        initialSort: [
            {
                column: "name",
                dir: "asc"
            }
        ],


        columnDefaults: {
            tooltip: function (e, cell) {
                const el = cell.getElement();
                if (el.scrollWidth > el.clientWidth) {
                    return cell.getValue();
                }

                return null;
            }
        },

        columns: [
            {
                title: "Nome",
                field: "name",
                headerFilter: "input",
                sorter: function (a, b) {
                    // Força conversão para string e remove espaços das pontas
                    var strA = String(a || "").trim();
                    var strB = String(b || "").trim();

                    // Extrai a primeira sequência numérica encontrada no início do texto
                    var matchA = strA.match(/^\d+/);
                    var matchB = strB.match(/^\d+/);

                    // Converte explicitamente para número (ou NaN se não houver número)
                    var numA = matchA ? Number(matchA[0]) : NaN;
                    var numB = matchB ? Number(matchB[0]) : NaN;
                    var temNumA = !isNaN(numA);
                    var temNumB = !isNaN(numB);

                    // 1. Caso ambos comecem com número
                    if (temNumA && temNumB) {
                        if (numA !== numB) {
                            return numA - numB; // Ordenação numérica pura (101 < 1000)
                        }
                        // Se os números forem iguais (ex: "100 RUA A" vs "100 RUA B"), ordena o restante alfabeticamente
                        return strA.localeCompare(strB, "pt-BR", { sensitivity: "base" });
                    }

                    // 2. Se apenas 'A' tem número -> 'A' vem primeiro
                    if (temNumA) return -1;

                    // 3. Se apenas 'B' tem número -> 'B' vem primeiro
                    if (temNumB) return 1;

                    // 4. Se nenhum tem número -> Ordenação alfabética simples
                    return strA.localeCompare(strB, "pt-BR", { sensitivity: "base" });
                }
            },
            {
                title: "Endereço",
                field: "street",
                headerFilter: "input",
                formatter: function (cell, formatterParams, onRendered) {
                    var rowData = cell.getData(); // Pega o objeto da linha inteira
                    const ruaNumero = rowData.street ? `${rowData.street} ${rowData.number},` : '';
                    const bairro = rowData.neighborhood ? `${rowData.neighborhood} -` : '';
                    // Retorna a combinação de HTML que você precisa
                    return `${ruaNumero} ${bairro} ${rowData.citystate}`;
                },
            },
            {
                title: "Latitude",
                field: "latitude",
                headerFilter: "input"
            },
            {
                title: "Longitude",
                field: "longitude",
                headerFilter: "input"
            },
            {
                title: "Tipo",
                field: "type",
                headerFilter: "input"
            },
            {
                title: "Contato",
                field: "contact",
                headerFilter: "input"
            },
            {
                title: "Ramal",
                field: "phone",
                headerFilter: "input"

            }
        ]
    });
}

async function baixarQTHs() {
    const response = await fetch("https://sentry.procempa.com.br/web/place/list", {
        headers: {
            "accept": "application/json",
            "content-type": "application/json",
            "x-requested-with": "XMLHttpRequest"
        },
        body: JSON.stringify({
            filter: [],
            page: 1,
            size: 2000,
            sort: [
                {
                    field: "id",
                    dir: "desc"
                }
            ]
        }),
        method: "POST",
        credentials: "include"
    });

    if (!response) return false;

    const dados = await response.json();
    return dados.data.data;
}

async function copiarAtendimentoParaWhatsApp(id) {
    let dadosAtendimento = await buscarAtendimento(id);
    if (!dadosAtendimento) return;

    dadosAtendimento.attendance.userCreated = dadosAtendimento.userCreated;
    dadosAtendimento = dadosAtendimento.attendance;
    const data = new Date(dadosAtendimento.systemUpdate);
    const dataFormatada =
        String(data.getDate()).padStart(2, '0') + '/' +
        String(data.getMonth() + 1).padStart(2, '0') + '/' +
        data.getFullYear() + ', ' +
        String(data.getHours()).padStart(2, '0') + ':' +
        String(data.getMinutes()).padStart(2, '0');

    const qthFato = dadosAtendimento.factPlace ? dadosAtendimento.factPlace + ' - ' : '';
    const enderecoFato = `${dadosAtendimento.factStreet ? dadosAtendimento.factStreet + ', ' : ''}${dadosAtendimento.factNumber ? dadosAtendimento.factNumber + ' - ' : ''}${dadosAtendimento.factNeighborhood ? dadosAtendimento.factNeighborhood : ''}`;
    const linkEndereco = dadosAtendimento.factLatitude && dadosAtendimento.factLongitude ? `https://www.google.com/maps?q=${dadosAtendimento.factLatitude},${dadosAtendimento.factLongitude}` : '';

    let mensagem = `*Demanda via ${dadosAtendimento.channel}*
                
*🚨ATIVAR AS CÂMERAS CORPORAIS🚨*

*Data-hora:* ${dataFormatada}

*Natureza:* ${dadosAtendimento.nature}

*Situação:*  ${dadosAtendimento.transcription}

*Endereço:*
    ${qthFato}${enderecoFato}
    ${linkEndereco}

*Contato denunciante:*
    *Nome:* ${dadosAtendimento.contactName || '-'}
    *Número:* ${dadosAtendimento.contactPhone || '-'}
    `;

    const obsSamu = dadosAtendimento.nature == 'Apoio ao Samu' ? `
Definir ponto de encontro e aguardar liberação para deslocamento.` : '';

    mensagem += obsSamu;

    try {
        await navigator.clipboard.writeText(mensagem);

        document.querySelector('#buttonCopiarParaWhatsAppMenu').innerHTML = '<i class="fa fa-check"></i>';
        setTimeout(() => {
            document.querySelector('#buttonCopiarParaWhatsAppMenu').innerHTML = '<i class="fa fa-copy"></i>';
        }, 1000);
    } catch (erro) {
        console.error("Erro ao copiar:", erro);
        return;
    }
    if (dadosAtendimento.attachment?.length) {
        const imagensIds = dadosAtendimento.attachment.map(imagem => imagem.id);
        const imagens = await Promise.all(
            imagensIds.map(async imagemId => {
                const imagem = await buscarImagem(imagemId);;
                if (!imagem) {
                    return null;
                }
                return imagem;
            })
        );
        window.postMessage({
            type: "enviarParaWhatsApp",
            dados: mensagem,
            imagens: imagens,
        }, "*");
    }
}

function inserirButtonNovosBAs() {
    const buttonNovosBAs = `<button id="btnNovosBAs" title="Abrir BAs pendentes" onclick=window.location.href="https://sentry.procempa.com.br/web/bos?pendentes=true" style="
        display:none;
        position:fixed;
        top:20px;
        right:20px;
        z-index:999999;
        background:#fff;
        border:1px solid #ccc;
        color: white;
        background-color: #eb595e;
        border-radius:10px;
        padding:10px 10px;
        align-items:center;
        box-shadow:0 2px 10px rgba(0,0,0,.2);
        cursor:pointer;
        height:25px;
        font-size:15px;
        gap: 5px;
    "
>
    <span id="contadorNovosBAs">0</span>
    <i class="fa fa-file"></i>
</button>`

    const tituloCAD = document.querySelector('#page-wrapper h2');
    if (tituloCAD.innerText != 'Central de Atendimento e Despacho') return;
    tituloCAD.insertAdjacentHTML('beforeend', buttonNovosBAs);
    verificarNovosBAs();
    setInterval(() => {
        verificarNovosBAs();
    }, 10000);
}

async function verificarNovosBAs() {
    const response = await fetch("https://sentry.procempa.com.br/web/bos/list", {
        headers: {
            "accept": "application/json",
            "content-type": "application/json",
            "x-requested-with": "XMLHttpRequest"
        },
        body: JSON.stringify({
            filter: [
                { field: "status", type: "in", value: ["PENDING"] }
            ],
            page: 1,
            size: 20,
            sort: [
                {
                    field: "id",
                    dir: "desc"
                }
            ]
        }),
        method: "POST",
        credentials: "include"
    });

    const dados = await response.json();
    const qtdNovosBAs = dados.data.data.length;
    document.querySelector('#btnNovosBAs').style.display = 'none';
    if (qtdNovosBAs == 0) return;
    document.querySelector('#contadorNovosBAs').innerText = qtdNovosBAs;
    document.querySelector('#btnNovosBAs').style.display = 'flex';
}

function inserirFiltroEquipes() {
    const filtroOrigem = document.querySelector('#garrisons-subtitles div.div-garrison-filter-counter:nth-child(2)');
    if (!filtroOrigem) return;

    const filtroEquipes = filtroOrigem.cloneNode(true);
    const areasId = ['2', '3', '4', '5', '6', '7', '8', '9', 'C', 'R', 'D'];
    const areasNome = [
        "Subintendência Regional Cruzeiro",
        "Subintendência Regional Partenon",
        "Subintendência Regional Leste",
        "Subintendência Regional Restinga",
        "Subintendência Regional Norte",
        "Subintendência Regional Eixo Baltazar",
        "Subintendência Regional Pinheiro",
        "Subintendência Regional Eixo Sul",
        "Subintendência Regional Centro",
        "Subintendência da Ronda Ostensiva Municipal",
        "Divisão de Ação Zoneada"
    ];
    filtroEquipes.querySelector('h5').setAttribute('style', 'display:flex;gap:5px');
    filtroEquipes.querySelector('h5').setAttribute('id', 'filtroEquipes');
    filtroEquipes.querySelector('h5').innerHTML = ``;
    filtroEquipes.querySelector('label').innerHTML = `Equipes`;
    areasId.forEach(item => {
        filtroEquipes.querySelector('h5').innerHTML += `<span area="${areasNome[areasId.indexOf(item)]}" class="span-garrisonsubtitles-custom-source source" onclick="ativarDesativarFiltro(this)" data-placement="top" title="Filtrar Equipes da ${areasNome[areasId.indexOf(item)]}">${item}</span>`;
    });

    filtroOrigem.insertAdjacentElement('afterend', filtroEquipes);
}

function ativarDesativarFiltro(botao) {
    botao.classList.toggle('filter-garrison');
    botao.parentNode.querySelectorAll('span').forEach(span => {
        if (botao != span) span.classList.remove('filter-garrison');
    });
    const inputFiltro = document.querySelector("#garrison-input-search");
    if (botao.classList.contains('filter-garrison')) {
        inputFiltro.value = botao.getAttribute('area');
        inputFiltro.dispatchEvent(new Event('input', {
            bubbles: true,
            cancelable: true
        }));
        return;
    }
    inputFiltro.value = '';
    inputFiltro.dispatchEvent(new Event('input', {
        bubbles: true,
        cancelable: true
    }));
}
//ouvirNovosAtendimentos();

function ouvirNovosAtendimentos() {
    let buscandoAtendimentos = false;

    // Recomendo aumentar de 1s para 5s/10s para não sobrecarregar o servidor
    setInterval(async () => {
        if (buscandoAtendimentos) return;
        buscandoAtendimentos = true;

        try {
            const atendimentosAbertos = await buscarAtendimentosAbertos();

            if (!atendimentosAbertos || !atendimentosAbertos.data) {
                return;
            }

            // Recupera IDs notificados do sessionStorage tratando corretamente o array
            const rawNotificados = localStorage.getItem('atendimentosJaNotificados');
            const atendimentosAlertados = rawNotificados ? rawNotificados.split(',') : [];

            atendimentosAbertos.data.forEach(atendimento => {
                const idString = atendimento.attendance_id;

                // Se já foi notificado ou ID é inválido, ignora
                if (!idString || atendimentosAlertados.includes(idString)) return;

                // Dispara notificação no Chrome
                enviarNotificacao('Novo Atendimento!', {
                    body: `${atendimento.attendance_nature || 'Atendimento'}\n${atendimento.attendance_factaddress || ''}`,
                    url: `https://sentry.procempa.com.br/web/despacho/attendance/${idString}/edit`
                });

                // Adiciona à lista de já alertados
                atendimentosAlertados.push(idString);
            });

            // Atualiza o storage com os novos IDs
            localStorage.setItem('atendimentosJaNotificados', atendimentosAlertados.join(','));

        } catch (error) {
            console.error("Erro ao verificar novos atendimentos:", error);
        } finally {
            // Garante que a flag seja liberada mesmo em caso de erro na requisição
            buscandoAtendimentos = false;
        }

    }, 3000); // 3 segundos é um intervalo mais seguro que 1 segundo
}

async function enviarNotificacao(titulo, opcoes = {}) {
    // 1. Verifica se o navegador suporta notificações
    if (!("Notification" in window)) {
        console.warn("Este navegador não suporta notificações de área de trabalho.");
        return;
    }

    // 2. Solicita permissão se ainda não foi concedida/negada
    if (Notification.permission !== "granted" && Notification.permission !== "denied") {
        await Notification.requestPermission();
    }

    // 3. Se tiver permissão, dispara a notificação
    if (Notification.permission === "granted") {
        const notificacao = new Notification(titulo, {
            icon: "https://sentry.procempa.com.br/web/public/assets/img/favicon.ico", // Ícone da notificação (opcional)
            badge: "https://sentry.procempa.com.br/web/public/assets/img/favicon.ico", // Ícone menor para mobile/Android
            body: opcoes.body || "",
        });
        // Ação ao clicar na notificação (ex: focar na janela do sistema)
        notificacao.onclick = function (event) {
            event.preventDefault();
            window.focus();
            if (opcoes.url) {
                // Abre o link do atendimento em uma nova aba (_blank)
                window.open(opcoes.url, '_blank');
            } else {
                // Se não houver URL específica, apenas foca na janela atual
                window.focus();
            }
            notificacao.close();
        };
    } else {
        console.warn("Permissão de notificação foi negada pelo usuário.");
    }
}

async function buscarAtendimentosAbertos() {
    const url = "https://sentry.procempa.com.br/despacho/attendance/list";

    // Body padrão baseado na sua requisição original
    const bodyPadrao = {
        filter: [
            { field: "attendance_statusname", type: "like", value: "ABERTO" }
        ]
    };

    const options = {
        method: "POST",
        mode: "cors",
        credentials: "include", // Envia os cookies de sessão do usuário
        headers: {
            "accept": "application/json",
            "accept-language": "pt-BR,pt;q=0.9,en-US;q=0.8,en;q=0.7",
            "cache-control": "no-cache",
            "content-type": "application/json",
            "pragma": "no-cache",
            "x-requested-with": "XMLHttpRequest"
        },
        // Usa o filtro passado por parâmetro ou o padrão se não for informado
        body: JSON.stringify(bodyPadrao)
    };

    try {
        const response = await fetch(url, options);

        if (!response.ok) {
            throw new Error(`Erro na requisição: ${response.status} - ${response.statusText}`);
        }

        const data = await response.json();
        return data;

    } catch (error) {
        console.error("Falha ao buscar atendimentos:", error);
        throw error;
    }
}


function ajustarNomeGuarniçãoTabelaGuarnicoesDisponiveis() {
    const intervalAguardarListagem = setInterval(() => {
        const osData = Tabulator.findTable("#tabela-os")[0] ? Tabulator.findTable("#tabela-os")[0].getData() : null;
        const tabelaGuarnicoesDisponiveis = document.querySelector("#garrisonNearby");
        if (!tabelaGuarnicoesDisponiveis) return;
        const linhas = Array.from(tabelaGuarnicoesDisponiveis.querySelectorAll('tr'));
        // Pega o cabeçalho
        linhas.shift();
        const cabecalho = linhas.shift();

        if (cabecalho && cabecalho.querySelectorAll('th')[1].innerText != 'OS') {
            // Adiciona a célula de cabeçalho no FIM do tr (use 'th' ou 'td')
            cabecalho.querySelectorAll('th')[1].innerText = 'OS';
        }

        const botoesDespachar = tabelaGuarnicoesDisponiveis.querySelectorAll('button');
        if (!botoesDespachar.length) return;
        botoesDespachar.forEach(botao => {
            const celulas = botao.closest('tr').querySelectorAll('td');
            const guarnicaoId = botao.getAttribute('garrisonid');
            const guarnicaoCard = document.querySelector(`#garrisons-cards-panel div[garrisonid='${guarnicaoId}']`);
            if (!guarnicaoCard) return;
            const guarnicaoNomeSpan = Array.from(guarnicaoCard.querySelectorAll('span')).find(span =>
                span.innerText.includes(' - Dia') ||
                span.innerText.includes(' - Noite') ||
                span.innerText.includes('Daz - ')
            );
            const subintendenciaSpan = Array.from(guarnicaoCard.querySelectorAll('span')).find(span =>
                span.innerText.includes('Subintendência') ||
                span.innerText.includes('Divisão')
            );
            if (subintendenciaSpan && osData) {
                const atividadesSubintendencia = osData.filter(atividade => subintendenciaSpan.innerText.includes(atividade.area));
                if (celulas[1].innerText != atividadesSubintendencia.map(atividade => `${atividade.nome.substring(0, 15)} - ${atividade.inicio.replace(/\b\d{2}\/\d{2}\/\d{4}\b/g, "")}`).join('\n'))
                    celulas[1].innerText = atividadesSubintendencia.map(atividade => `${atividade.nome.substring(0, 15)} - ${atividade.inicio.replace(/\b\d{2}\/\d{2}\/\d{4}\b/g, "")}`).join('\n');
            }
            if (!guarnicaoNomeSpan) return;
            if (celulas[0].innerText == guarnicaoNomeSpan.innerText) return;
            celulas[0].innerText = guarnicaoNomeSpan.innerText;
        })

    }, 100);
}

function inserirAtalhoBoletins() {
    const botaoMenuAtendimentos = document.querySelector("#menu-attendance");
    if (!botaoMenuAtendimentos) return;
    const botaoMenuBAs = botaoMenuAtendimentos.cloneNode(true);
    botaoMenuBAs.setAttribute('id', 'menu-bas');
    botaoMenuBAs.querySelector('a').setAttribute('href', '/web/bos');
    botaoMenuBAs.querySelector('i').setAttribute('class', 'fa fa-file');
    botaoMenuBAs.querySelector('span').setAttribute('id', 'icon-span-bas');
    botaoMenuBAs.querySelector('span').innerText = 'Boletins';
    botaoMenuAtendimentos.insertAdjacentElement('afterend', botaoMenuBAs);
}

function inserirButtonDespachosSemCad() {
    const tituloCAD = document.querySelector('#page-wrapper h2');
    if (tituloCAD.innerText != 'Central de Atendimento e Despacho') return;
    const container = document.createElement("div");
    container.id = "containerDespachosCAD";
    container.style.cssText = `
    position: fixed;
    top: 20px;
    right: 70px;
    display: flex;
    gap: 5px;
    z-index: 999999;
`;

    document.body.appendChild(container);

    for (let index = 1; index < 5; index++) {
        const button = `
        <button class="despachosSemCAD"
            qualCad="${index}"
            title="Abrir Despachos Sem CAD"
            onclick="window.location.href='https://sentry.procempa.com.br/web/despacho/dispatch?pendentes='"
            style="
                display:none;
                background:#eb595e;
                border:1px solid #ccc;
                color:white;
                border-radius:10px;
                padding:0 10px 10px 10px;
                align-items:center;
                box-shadow:0 2px 10px rgba(0,0,0,.2);
                cursor:pointer;
                height:25px;
                font-size:15px;
                gap:5px;
            ">
            <span>CAD ${index} - <b>0</b></span>
            <i class="fa-solid fa-clipboard-list"></i>
        </button>`;

        container.insertAdjacentHTML("beforeend", button);
    }

    setInterval(async () => {
        const despachosSemCad = await verificarDespachosSemCad();
        const botoesDespachosSemCad = document.querySelectorAll('.despachosSemCAD');
        if (!despachosSemCad.length) {
            botoesDespachosSemCad.forEach(botao => {
                botao.style.display = 'none';
            });
            return;
        }
        const cadSeparados = separarCads(despachosSemCad);

        for (let index = 0; index < cadSeparados.length; index++) {
            const cads = cadSeparados[index];
            botoesDespachosSemCad[index].querySelector('b').innerText = cads.length;
            botoesDespachosSemCad[index].setAttribute('onclick', `window.location.href='https://sentry.procempa.com.br/web/despacho/dispatch?pendentes=${cads.join('_')}'`);
            botoesDespachosSemCad[index].style.display = cads.length ? '' : 'none';
        }
    }, 1000);
}

async function verificarDespachosSemCad() {
    const dtStartObj = new Date(Date.now() - 24 * 60 * 60 * 1000);

    const dtStartFormatado =
        `${String(dtStartObj.getDate()).padStart(2, "0")}/` +
        `${String(dtStartObj.getMonth() + 1).padStart(2, "0")}/` +
        `${dtStartObj.getFullYear()} ` +
        `${String(dtStartObj.getHours()).padStart(2, "0")}:` +
        `${String(dtStartObj.getMinutes()).padStart(2, "0")}`;

    const dtEndObj = new Date();

    const dtEndFormatado =
        `${String(dtEndObj.getDate()).padStart(2, "0")}/` +
        `${String(dtEndObj.getMonth() + 1).padStart(2, "0")}/` +
        `${dtEndObj.getFullYear()} ` +
        `${String(dtEndObj.getHours()).padStart(2, "0")}:` +
        `${String(dtEndObj.getMinutes()).padStart(2, "0")}`;

    const despachos = await listarDespachos(dtStartFormatado, dtEndFormatado);
    if (!despachos || !despachos.data.length) return;
    const resultados = await Promise.all(
        despachos.data.map(async despacho => {
            const despachoDados = await buscarDespacho(despacho.id);
            if (!despachoDados) {
                return null;
            }
            const inicial = despachoDados.dispatch?.initialObservation ?? "";
            const final = despachoDados.dispatch?.finalObservation ?? "";
            if (inicial.toUpperCase().includes("QTA") || final.toUpperCase().includes("QTA") || inicial.includes("GCM-POA202") || final.includes("GCM-POA202")) {
                return null
            };

            return {
                despacho,
                despachoDados
            };
        })
    );

    const despachosSemCad = resultados.filter(Boolean);
    if (!despachosSemCad.length) return despachosSemCad;
    const basRecebidos = await buscarNumeroBAsRecebidos(despachosSemCad.length);
    const despachosSemCadComBA = despachosSemCad.filter(despacho => basRecebidos.includes(despacho.despacho.occurrenceNumber));
    return despachosSemCadComBA;

}


async function buscarNumeroBAsRecebidos(qtdDespachos) {
    const response = await fetch("https://sentry.procempa.com.br/web/bos/list", {
        method: "POST",
        credentials: "include",
        headers: {
            "Content-Type": "application/json",
            "Accept": "application/json",
            "X-Requested-With": "XMLHttpRequest"
        },
        body: JSON.stringify({
            filter: [{
                field: "status",
                type: "in",
                value: [
                    "APPROVED",
                    "PENDING",
                    "REJECTED"
                ]
            }],
            page: 1,
            size: qtdDespachos,
            sort: [{
                field: "id",
                dir: "desc"
            }]
        })
    });

    const dados = await response.json();
    return dados.data.data.map(ba => ba.id);
}

function separarCads(despachos) {
    const divisoesCads = [[], [], [], []]; //Norte, Sul, Centro, Outras
    despachos.forEach(despacho => {
        const subintendencia = despacho.despachoDados.dispatch.garrison?.sectors;
        if (!subintendencia) return divisoesCads[3].push(despacho.despacho.id);
        if (
            subintendencia[0].includes('Norte') ||
            subintendencia[0].includes('Baltazar') ||
            subintendencia[0].includes('Leste') ||
            subintendencia[0].includes('Partenon')
        ) {
            divisoesCads[0].push(despacho.despacho.id);
            return;
        };
        if (
            subintendencia[0].includes('Cruzeiro') ||
            subintendencia[0].includes('Sul') ||
            subintendencia[0].includes('Pinheiro') ||
            subintendencia[0].includes('Restinga')
        ) {
            divisoesCads[1].push(despacho.despacho.id);
            return;
        };
        if (subintendencia[0].includes('Centro')) {
            divisoesCads[2].push(despacho.despacho.id);
            return;
        };
        divisoesCads[3].push(despacho.despacho.id);
    })
    return divisoesCads;
}

async function listarDespachos(dtStart, dtEnd) {
    const response = await fetch("https://sentry.procempa.com.br/despacho/dispatch/list", {
        method: "POST",
        credentials: "include",
        headers: {
            "Accept": "application/json",
            "Content-Type": "application/json",
            "X-Requested-With": "XMLHttpRequest"
        },
        body: JSON.stringify({
            filter: [
                {
                    field: "date",
                    type: "keywords",
                    value: {
                        dtStart,
                        dtEnd
                    }
                },
                {
                    field: "has_bo",
                    type: "like",
                    value: "withBO"
                }
            ]
        })
    });

    if (!response.ok) {
        throw new Error(`Erro ${response.status}`);
    }

    return await response.json();
}

async function buscarDespacho(id) {
    const response = await fetch(
        `https://sentry.procempa.com.br/despacho/dispatch/${id}`,
        {
            method: "GET",
            credentials: "include",
            headers: {
                "Accept": "application/json, text/plain, */*"
            }
        }
    );

    if (!response.ok) {
        throw new Error(`Erro ${response.status}`);
    }

    return await response.json();
}
//inserirBotaoResolverCercamento();
function inserirBotaoResolverCercamento() {
    setInterval(() => {
        const botaoEncerrarAtendimento = document.querySelector("#end-attendance");
        if (!botaoEncerrarAtendimento) return;
        const botaoResolverCercamento = document.querySelector("#resolverCercamento");
        if (botaoResolverCercamento) return;
        const botaoHtml = '<button id="resolverCercamento" onclick="resolverEsteAtendimento()" class="btn btn-primary">Salvar</button>'
        botaoEncerrarAtendimento.insertAdjacentHTML('afterend', botaoHtml);
        botaoEncerrarAtendimento.style.display = 'none';
    }, 1000);
}

async function resolverEsteAtendimento() {
    const observacao = document.querySelector("#observation");
    if (!observacao.value.includes('N.º chamado no cercamento')) return document.querySelector("#end-attendance").click();
    const [id, tipo] = observacao.value
        .split(": ")[1]
        .split('\n')[0]
        .split("/");
    const status = encodeURIComponent(document.querySelector("#attendance-status").value);
    const operador = document.querySelector("#icon-span-myUser").innerText.toLowerCase();
    const token = await obterTokenValido(USUARIO, SENHA);
    const secao = tipo == 'Reconhecimento' ? 'analytics' : 'vandalism';
    const resolveu = await resolverAlerta(id, operador, token, secao, status);
    if (resolveu)
        document.querySelector("#end-attendance").click();
}

async function gerarBA(idDespacho) {
    if (!idDespacho) {
        return false;
    }

    const formData = new FormData();
    formData.append("dispatchId", String(idDespacho));

    const resposta = await fetch(
        "https://sentry.procempa.com.br/despacho/dispatch/generateNumberBo/",
        {
            method: "POST",
            credentials: "include",
            headers: {
                "Accept": "application/json, text/plain, */*",
                "Cache-Control": "no-cache",
                "Pragma": "no-cache"
            },
            body: formData
        }
    );

    if (!resposta.ok) {
        const erroTexto = await resposta.text();
        console.error(`Erro HTTP ${resposta.status} ao gerar BA:`, erroTexto);
        return false;
    }

    const texto = (await resposta.text()).trim();
    if (!texto) {
        console.warn("Resposta vazia ao gerar BA para o despacho:", idDespacho);
        return false;
    }

    try {
        const dados = JSON.parse(texto);
        if (!dados) return false;
        return dados.id ?? false;
    } catch (erroParse) {
        // Caso o backend retorne diretamente o número/ID como texto puro (ex.: "12345")
        console.warn("Resposta não era JSON, retornando texto bruto:", texto, erroParse);
        return texto;
    }
}

async function cancelarBA(idBA) {
    const resposta = await fetch(
        "https://sentry.procempa.com.br/despacho/bogcm/invalidate",
        {
            method: "POST",
            credentials: "include",
            headers: {
                "Content-Type": "application/x-www-form-urlencoded"
            },
            body: new URLSearchParams({
                id: idBA,
                observation: "Despacho cancelado."
            })
        }
    );
}

async function encerrarDespacho(idDespacho) {
    const dispatch = {
        dispatchId: parseInt(idDespacho),
        nature: "Teste de Sistema",
        cancelSupport: false,
        flagrant: false,
        infracionalAct: false,
        publicPatrimony: false,
        notFound: false,
        policeAuthority: false,
        indicted: false,
        notCriminal: false,
        refuellingList: [],
        maintenanceList: []
    };

    const formData = new FormData();

    formData.append(
        "dispatchJson",
        JSON.stringify(dispatch)
    );

    const resposta = await fetch(
        "/despacho/dispatch/setClosedDispatch/",
        {
            method: "POST",
            credentials: "include",
            body: formData
        }
    );

    console.log("Status:", resposta.status);
    console.log("OK:", resposta.ok);

    const texto = await resposta.text();

    console.log("Resposta:", JSON.stringify(texto));
}

function inserirBotaoProgramarDespacho() {
    setInterval(() => {
        const botoesDespachar = document.querySelectorAll("#garrisonNearby button[id*=dispatch-garrison]");
        if (!botoesDespachar.length) return;

        const botaoProgramarDespachoJaExiste = document.querySelector('button[id*=programar-garrison]')
        if (botaoProgramarDespachoJaExiste) return;

        botoesDespachar.forEach(botaoDespachar => {
            const botaoProgramarDespacho = botaoDespachar.cloneNode(true);
            botaoProgramarDespacho.innerText = 'Programar Despacho';
            botaoProgramarDespacho.setAttribute('id', botaoDespachar.id.replace('dispatch-', 'programar-'));
            botaoProgramarDespacho.setAttribute('onclick', botaoDespachar.getAttribute('onclick').replace('setDispatchByAttendanceNearby', 'prepararProgramarDespacho'));
            botaoDespachar.insertAdjacentElement('afterEnd', botaoProgramarDespacho);
        })
    }, 1000);
}

function inserirBotaoDespachosProgramados() {
    setInterval(() => {
        const buttonAjuda = document.querySelector('button[data-mdb-target="#garrison-help"]');
        if (!buttonAjuda) return;

        const buttonVerDespachosProgramados = document.querySelector('#buttonVerDespachosProgramados');
        if (buttonVerDespachosProgramados) return;

        buttonAjuda.insertAdjacentHTML('beforeBegin', `
        <button type="button" class="btn btn-xs btn-help-cards" id="buttonVerDespachosProgramados" onclick="verDespachosProgramados()" title="DespachosProgramados">
            <i class="fa fa-clock"></i>
        </button>`);

        buttonAjuda.parentNode.setAttribute('style', 'display: inline-flex;align-items: center;gap: 4px;width: fit-content');
    }, 1000);
}

async function verDespachosProgramados() {
    const modalDespachosProgramados = document.querySelector('#modalDespachosProgramados');
    if (!modalDespachosProgramados) {
        const agora = new Date();
        const vinteQuatroHorasAtras = new Date(agora.getTime() - 24 * 60 * 60 * 1000);

        const formatarDataHora = (data) => {
            const pad = (n) => String(n).padStart(2, "0");

            const dia = pad(data.getDate());
            const mes = pad(data.getMonth() + 1);
            const ano = data.getFullYear();
            const hora = pad(data.getHours());
            const minuto = pad(data.getMinutes());

            return `${dia}/${mes}/${ano} ${hora}:${minuto}`;
        };

        const dataInicialPronta = formatarDataHora(vinteQuatroHorasAtras);
        const dataFinalPronta = formatarDataHora(agora);

        const atendimentosAbertos = await buscarAtendimentosAbertos() || '';

        const guarnicoes = await buscarGuarnicoes(
            dataInicialPronta,
            dataFinalPronta,
            true
        );
        const despachosProgramados = await buscarDespachosProgramados() || '';
        inserirModalDespachosProgramados();
        popularSelectsModalDespachosProgramados(atendimentosAbertos, guarnicoes);


        criarTabelaDespachosProgramados(despachosProgramados);
    }
    document.querySelector('#modalDespachosProgramados').style.display = 'block';
}

function inserirModalDespachosProgramados() {
    if (document.querySelector('#modalDespachosProgramados')) return;
    const modal = document.createElement('div');
    modal.setAttribute('class', "modal inmodal");
    modal.setAttribute('id', "modalDespachosProgramados");
    modal.setAttribute('style', "display:none");
    modal.innerHTML = `
            <div class="modal-dialog modal-dialog-centered modal-xl modal-dialog-scrollable">
                <div class="modal-content">
                <div class="modal-header">
                    <h3 class="modal-title">Despachos Programados</h3>
                </div>

                <div class="modal-body">
                    <div style="display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-bottom: 14px; padding: 10px 12px; background-color: #f8f9fa; border: 1px solid #e7eaec; border-radius: 3px;">
                    <select id="selectAtendimentosAbertos" class="form-control input-sm" title="Atendimento" style="display: inline-block; width: auto; min-width: 140px; height: 30px; padding: 4px 8px; font-size: 12px; line-height: 1.4; color: #555; background-color: #fff; border: 1px solid #d2d6de; border-radius: 3px;">
                    </select>

                    <select id="selectGuarnicoes" class="form-control input-sm" title="Guarnição" style="display: inline-block; width: auto; min-width: 140px; height: 30px; padding: 4px 8px; font-size: 12px; line-height: 1.4; color: #555; background-color: #fff; border: 1px solid #d2d6de; border-radius: 3px;">
                    </select>

                    <input type="datetime-local" id="inputDataHoraDespacho" class="form-control input-sm" title="Data e hora do despacho" style="display: inline-block; width: auto; height: 30px; padding: 4px 8px; font-size: 12px; line-height: 1.4; color: #555; background-color: #fff; border: 1px solid #d2d6de; border-radius: 3px;" />

                    <label style="display: inline-flex; align-items: center; gap: 6px; margin: 0 4px; font-size: 12px; font-weight: 500; color: #555; cursor: pointer; user-select: none;">
                        <input type="checkbox" id="checkboxApenasLiberados" name="checkboxApenasLiberados" style="margin: 0; width: 14px; height: 14px; accent-color: #1ab394; cursor: pointer;" />
                        <span>Apenas quando guarnição estiver sem despacho</span>
                    </label>

                    <button type="button" class="btn btn-sm btn-primary" onclick="programarDespacho()" style="white-space: nowrap;">
                        Programar Despacho
                    </button>
                    </div>

                    <div id="tabela-despachos-programados"></div>
                </div>

                <div class="modal-footer">
                    <button type="button" class="btn btn-default" data-mdb-dismiss="modal" aria-label="Close">Ok</button>
                </div>
                </div>
            </div>
        </div>`
    document.querySelector('body').insertAdjacentElement('beforeEnd', modal);
    document.addEventListener("mousedown", (e) => {
        const modal = document.querySelector("#modalDespachosProgramados .modal-content");
        if (!modal.contains(e.target)) {
            document.querySelector("#modalDespachosProgramados").style.display = 'none';
        }
    });
    modal.querySelector('button[data-mdb-dismiss="modal"]').addEventListener('click', () => {
        modal.style.display = 'none';
    });

}

function popularSelectsModalDespachosProgramados(atendimentosAbertos, guarnicoes) {
    const selectAtendimentosAbertos = document.querySelector('#selectAtendimentosAbertos');
    const selectGuarnicoes = document.querySelector('#selectGuarnicoes');

    selectAtendimentosAbertos.innerHTML = '';
    atendimentosAbertos.data.forEach(atendimento => {
        selectAtendimentosAbertos.innerHTML += `
            <option value="${atendimento.attendance_id}">${atendimento.attendance_protocol}</option>
        `;
    })

    selectGuarnicoes.innerHTML = '';
    guarnicoes.forEach(guarnicao => {
        selectGuarnicoes.innerHTML += `
            <option value="${guarnicao.garrison_id}">${guarnicao.garrison_team}</option>
        `;
    })

}

function criarTabelaDespachosProgramados(despachos) {
    if (!despachos) return;

    tabelaDespachosProgramados = new Tabulator("#tabela-despachos-programados", {
        maxHeight: "500px",
        data: despachos,
        persistentConfig: true,
        pagination: "local",
        locale: "pt-br",
        langs: {
            "pt-br": {
                "pagination": {
                    "page_size": "Mostrar",
                    "page_title": "Ir para a página",
                    "first": "Primeira",
                    "first_title": "Primeira Página",
                    "last": "Última",
                    "last_title": "Última Página",
                    "prev": "Anterior",
                    "prev_title": "Página Anterior",
                    "next": "Próxima",
                    "next_title": "Próxima Página",
                    "all": "Todos",
                }
            }
        },
        paginationSize: 10,
        paginationSizeSelector: [5, 10, 20, 50, true],
        paginationButtonCount: 5,
        persistence: {
            columns: true,
            filter: true,
            sort: true,
            headerFilter: true
        },
        layout: "fitColumns",

        rowFormatter: function (row) {
            const element = row.getElement();
            element.style.cursor = "pointer";

            // Evita registrar múltiplos listeners caso o rowFormatter rode novamente
            if (element.dataset.clickBound) return;
            element.dataset.clickBound = "true";

            element.addEventListener("click", (e) => {
                if (e.target.closest(".celula-acao") || e.target.closest(".btn-acao")) {
                    return;
                }

                const data = row.getData();
                if (data.atendimentoId == "-") return;

                window.open(
                    `https://sentry.procempa.com.br/web/despacho/attendance/${data.atendimentoId}/edit`,
                    "_blank"
                );
            });
        },

        initialSort: [
            {
                column: "name",
                dir: "asc"
            }
        ],

        columnDefaults: {
            tooltip: function (e, cell) {
                const el = cell.getElement();
                if (el.scrollWidth > el.clientWidth) {
                    return cell.getValue();
                }
                return null;
            }
        },

        columns: [
            {
                title: "Protocolo",
                field: "protocolo",
                headerFilter: "input",
                sorter: function (a, b) {
                    var strA = String(a || "").trim();
                    var strB = String(b || "").trim();

                    var matchA = strA.match(/^\d+/);
                    var matchB = strB.match(/^\d+/);

                    var numA = matchA ? Number(matchA[0]) : NaN;
                    var numB = matchB ? Number(matchB[0]) : NaN;
                    var temNumA = !isNaN(numA);
                    var temNumB = !isNaN(numB);

                    if (temNumA && temNumB) {
                        if (numA !== numB) {
                            return numA - numB;
                        }
                        return strA.localeCompare(strB, "pt-BR", { sensitivity: "base" });
                    }

                    if (temNumA) return -1;
                    if (temNumB) return 1;

                    return strA.localeCompare(strB, "pt-BR", { sensitivity: "base" });
                }
            },
            {
                title: "Natureza",
                field: "natureza",
                headerFilter: "input"
            },
            {
                title: "Endereço",
                field: "endereco",
                headerFilter: "input"
            },
            {
                title: "Guarnição",
                field: "guarnicao",
                headerFilter: "input",
            },
            {
                title: "Horário",
                field: "horario",
                headerFilter: "input",
            },
            {
                title: "Apenas Se Liberada",
                field: "apenasLiberada",
                headerFilter: "input",
            },
            {
                title: "Ações",
                cssClass: "celula-acao",
                hozAlign: "center",
                headerSort: false,
                width: 90,
                formatter: function () {
                    return "<button type='button' class='btn-acao' title='Excluir'><i class='fa fa-trash'></i></button>";
                },
                cellClick: async function (e, cell) {
                    const btn = e.target.closest(".btn-acao");
                    if (!btn) return;

                    const row = cell.getRow();
                    const dadosLinha = row.getData();
                    const despachoExcluido = await excluirDespachoProgramado(dadosLinha);
                }
            }
        ]
    });

    return tabelaDespachosProgramados;
}

function objetosTemMesmasChavesEValores(a, b) {
    if (Object.is(a, b)) return true;
    if (a === null || b === null || typeof a !== "object" || typeof b !== "object") {
        return false;
    }

    const chavesA = Object.keys(a);
    const chavesB = Object.keys(b);

    if (chavesA.length !== chavesB.length) return false;

    return chavesA.every(
        (chave) =>
            Object.prototype.hasOwnProperty.call(b, chave) &&
            Object.is(a[chave], b[chave])
    );
}

function prepararProgramarDespacho(atendimentoId, guarnicaoId) {
    verDespachosProgramados();
    const esperaSelectDespachoProgramadoFicarPronto = setInterval(() => {
        const selectAtendimentosAbertos = document.querySelector('#selectAtendimentosAbertos');
        if (!selectAtendimentosAbertos) return;
        clearInterval(esperaSelectDespachoProgramadoFicarPronto);

        const selectGuarnicoes = document.querySelector('#selectGuarnicoes');
        selectAtendimentosAbertos.value = atendimentoId;
        selectGuarnicoes.value = guarnicaoId;


    }, 1000);
}

async function programarDespacho() {
    const selectAtendimentosAbertos = document.querySelector('#selectAtendimentosAbertos');
    const selectGuarnicoes = document.querySelector('#selectGuarnicoes');
    const inputDataHoraDespacho = document.querySelector('#inputDataHoraDespacho');
    const checkboxApenasLiberados = document.querySelector('#checkboxApenasLiberados');

    if (inputDataHoraDespacho.value == '') return;

    const dadosAtendimento = await buscarAtendimento(selectAtendimentosAbertos.value);

    const despachoPronto = {
        atendimentoId: selectAtendimentosAbertos.value,
        guarnicao: selectGuarnicoes.value,
        horario: inputDataHoraDespacho.value,
        apenasLiberada: checkboxApenasLiberados.checked,
        protocolo: dadosAtendimento.attendance.protocol,
        natureza: dadosAtendimento.attendance.nature,
        endereco: dadosAtendimento.attendance.factStreet || ''
    }

    const despachosProgramadosSalvos = await buscarDespachosProgramados();

    despachosProgramadosSalvos.push(despachoPronto);
    await salvarDespachoProgramado(despachosProgramadosSalvos);
    tabelaDespachosProgramados.replaceData(despachosProgramadosSalvos);

}

async function buscarDespachosProgramados() {

    const response = await fetch(
        `https://sentry.procempa.com.br/despacho/activity/11`,
        {
            credentials: "include"
        }
    );

    const dados = await response.json();
    const associacoes = dados?.activity?.activityObservation || '[]';
    return JSON.parse(associacoes);
}

async function salvarDespachoProgramado(despachos) {
    const activityObservation = JSON.stringify(despachos);
    const dados = await fetch(
        'https://sentry.procempa.com.br/despacho/activity/11',
        {
            credentials: 'include'
        }
    ).then(r => r.json());

    const atividade = dados.activity;

    const payload = {
        onDuty: atividade.onDuty.split('-').reverse().join('/'),
        activityObservation: activityObservation,
        bossInspector: String(atividade.bossInspector),
        garrison: atividade.garrison,
        bos: atividade.bos,
        systemUpdate: atividade.systemUpdate
    };

    const response = await fetch(
        'https://sentry.procempa.com.br/despacho/activity/11',
        {
            method: 'PUT',
            credentials: 'include',
            headers: {
                'Accept': 'application/json, text/plain, */*',
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(payload)
        }
    );

    const texto = await response.text();

    return texto;
}

// Serializa exclusões para evitar condição de corrida quando vários vencem juntos
let filaExclusao = Promise.resolve();

function enfileirarExclusaoDespacho(despachoAExcluir) {
    filaExclusao = filaExclusao.then(() => excluirDespachoProgramado(despachoAExcluir));
    return filaExclusao;
}

async function excluirDespachoProgramado(despachoAExcluir) {
    const despachosProgramados = await buscarDespachosProgramados();
    if (!Array.isArray(despachosProgramados) || !despachosProgramados.length) {
        return true;
    }

    const despachosAtualizados = despachosProgramados.filter(
        (despacho) => !objetosTemMesmasChavesEValores(despacho, despachoAExcluir)
    );

    await salvarDespachoProgramado(despachosAtualizados);
    tabelaDespachosProgramados.replaceData(despachosAtualizados);
    return true;
}

function formatarDataHora(data) {
    const pad = (n) => String(n).padStart(2, "0");

    const dia = pad(data.getDate());
    const mes = pad(data.getMonth() + 1);
    const ano = data.getFullYear();
    const hora = pad(data.getHours());
    const minuto = pad(data.getMinutes());

    return `${dia}/${mes}/${ano} ${hora}:${minuto}`;
}

function monitorarDespachosProgramados() {
    let buscando = false;

    setInterval(async () => {
        if (buscando) return;
        buscando = true;

        try {
            const despachos = await buscarDespachosProgramados();

            if (!Array.isArray(despachos) || !despachos.length) return;

            const agora = new Date();
            const candidatosVencidos = despachos.filter(
                (despacho) => despacho.horario && agora > new Date(despacho.horario)
            );


            if (!candidatosVencidos.length) return;

            // Busca as guarnições apenas uma vez por ciclo se algum vencido exigir "apenasLiberada"
            const precisaChecarLiberada = candidatosVencidos.some((d) => Boolean(d.apenasLiberada));
            let guarnicoes = [];

            if (precisaChecarLiberada) {
                const vinteQuatroHorasAtras = new Date(agora.getTime() - 24 * 60 * 60 * 1000);
                const dataInicialPronta = formatarDataHora(vinteQuatroHorasAtras);
                const dataFinalPronta = formatarDataHora(agora);

                const respostaGuarnicoes = await buscarGuarnicoes(
                    dataInicialPronta,
                    dataFinalPronta,
                    true
                );
                guarnicoes = Array.isArray(respostaGuarnicoes) ? respostaGuarnicoes : [];
            }

            const despachosVencidos = [];

            for (const despacho of candidatosVencidos) {
                if (!despacho.apenasLiberada) {
                    const blocoGuarnicao = document.querySelector(`#garrisons-cards-panel div[garrisonid="${despacho.guarnicao}"]`);
                    const idDespacho = blocoGuarnicao.getAttribute('dispatchid');
                    if (idDespacho) {
                        const baId = blocoGuarnicao.querySelector('i.fa-file') ? blocoGuarnicao.querySelector('i.fa-file').nextElementSibling.innerText : await gerarBA(idDespacho);
                        await encerrarDespacho(idDespacho);
                    }

                    despachosVencidos.push(despacho);
                    continue;
                }

                const guarnicao = guarnicoes.find(
                    (g) => String(g.garrison_id) === String(despacho.guarnicao)
                );

                if (guarnicao && guarnicao.garrison_status === "Livre") {
                    despachosVencidos.push(despacho);
                }
            }

            if (!despachosVencidos.length) return;

            await Promise.allSettled(
                despachosVencidos.map((despacho) =>
                    despacharAtendimento({
                        garrisonId: despacho.guarnicao,
                        attendanceId: despacho.atendimentoId,
                        nature: despacho.natureza,
                    }).then(() => enfileirarExclusaoDespacho(despacho))
                )
            );
        } catch (erro) {
            console.error("Erro ao monitorar despachos programados:", erro);
        } finally {
            buscando = false;
        }
    }, 5000);
}

async function despacharAtendimento({
    garrisonId,
    attendanceId,
    nature,
    mileage = "",
    dispatchToCloseId = "",
    finalObservation = "",
    allowViewCall = false,
}) {
    const params = new URLSearchParams({
        garrisonId: String(garrisonId ?? ""),
        attendanceId: String(attendanceId ?? ""),
        nature: String(nature ?? ""),
        mileage: String(mileage ?? ""),
        dispatchToCloseId: String(dispatchToCloseId ?? ""),
        finalObservation: String(finalObservation ?? ""),
        allowViewCall: String(Boolean(allowViewCall)),
    });

    const response = await fetch(
        "https://sentry.procempa.com.br/despacho/dispatch/setDispatch/",
        {
            method: "POST",
            headers: {
                "accept": "*/*",
                "accept-language": "pt-BR,pt;q=0.9,en-US;q=0.8,en;q=0.7,es;q=0.6",
                "cache-control": "no-cache",
                "content-type": "application/x-www-form-urlencoded; charset=UTF-8",
                "pragma": "no-cache",
                "x-requested-with": "XMLHttpRequest",
            },
            referrer: "https://sentry.procempa.com.br/web/despacho/dashboard",
            body: params.toString(),
            mode: "cors",
            credentials: "include",
        }
    );

    if (!response.ok) {
        throw new Error(`Erro na requisição: ${response.status} ${response.statusText}`);
    }

    const contentType = response.headers.get("content-type") || "";
    if (contentType.includes("application/json")) {
        return await response.json();
    }

    return await response.text();
}

