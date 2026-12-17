async function buscarConsulta(dados) { //primeiro consulta pelo CPF, caso não ache, consulta por Nome, Mãe e Nascimento
    const estaLogado = await verificarLoginConsultasIntegradas();
    if (!estaLogado) {
        abrirAbaConsultas();
        return 'deslogado';
    }

    const cpf = dados.cpf;
    let individuoHtml = await buscarListaIndividuosPorCPF(cpf);

    if (!individuoHtml) { //caso não exista indivíduo com esse CPF
        console.log('CPF não cadastrado');
        const nome = dados.nome.replaceAll(' ', '+');
        const mae = dados.mae.replaceAll(' ', '+');
        const nascimento = dados.Nascimento.replaceAll('/', '%2F');
        individuoHtml = await buscarListaIndividuosPorNome(nome, mae, nascimento);

    }

    if (!individuoHtml) {
        console.log('Nome não cadastrado');
        const dadosSentry = await buscarDadosSentry(dados);
        return dadosSentry;
    }

    const individuoObj = normalizarDadosIndividuo(individuoHtml);
    console.log(individuoObj);

    const dadosBasicosHtml = await buscarDadosBasicos(individuoObj);

    const dadosBasicosObj = normalizarDadosBasicos(dadosBasicosHtml);
    dadosBasicosObj.cpf = dados.cpf;

    const ocorrenciasHtml = await buscarOcorrencias(individuoObj.ig);
    const ocorrenciasObj = extrairOcorrencias(ocorrenciasHtml);

    const imagem = await buscarImagem(individuoObj.rg);

    const dadosSentry = await buscarDadosSentry(dadosBasicosObj, imagem);


    const consultaPronta = {
        basicos: dadosBasicosObj,
        ocorrencias: ocorrenciasObj,
        foto: dadosSentry.foto || imagem,
        bas: dadosSentry.bas
    }

    return consultaPronta;
}

async function buscarDadosSentry(dadosBasicosObj, imagem) {
    const dadosSentry = ajustarDadosIndividuo(dadosBasicosObj);
    const individuoSentry = await verificarExistenciaIndividuoBanco(dadosSentry);
    if (individuoSentry == 'deslogado') return { bas: null, foto: null };
    if (!individuoSentry) {
        criarIndividuo(dadosSentry, imagem);
        return { bas: null, foto: null }
    }
    const fotoId = await buscarIdFotoSentry(dadosSentry.CPF.replace(/\D/g, ""));
    const fotoBlob = fotoId ? await buscarFotoSentry(fotoId) : null;
    const bas = await buscarNumBAs(dadosSentry.CPF.replace(/\D/g, ""));
    const respBas = await Promise.all(
        bas.map(async numero => {
            return await buscarBO(numero, dadosSentry.CPF.replace(/\D/g, ""));
        }));
    return { bas: respBas, foto: fotoBlob };
}

async function verificarLoginConsultasIntegradas() {
    try {
        const resposta = await fetch(
            "https://www.consultasintegradas.rs.gov.br/csi/csi/INTERFACE/jsp/Individuo-Pesquisa.jsp",
            {
                method: "GET",
                credentials: "include",
                cache: "no-store"
            }
        );

        console.log("Status:", resposta.status);
        console.log("URL final:", resposta.url);

        if (!resposta.ok) {
            return false;
        }

        const html = await resposta.text();
        // Ajuste esses testes conforme o comportamento real do sistema
        if (
            html.includes("Individuo-Pesquisa") ||
            html.includes("Pesquisa")
        ) {
            return true;
        }

        return false;

    } catch (erro) {
        console.error("Erro ao verificar login:", erro);
        return false;
    }

}

async function buscarListaIndividuosPorCPF(cpf) {
    const response = await fetch(
        `https://www.consultasintegradas.rs.gov.br/csi/csi/INTERFACE/jsp/Individuo_Lista_Nomes_NEW.jsp?TR=on&N_cpf=${cpf}&acao=cpf`,
        {
            method: "GET",
            credentials: "include"
        }
    );

    const buffer = await response.arrayBuffer();

    const decoder = new TextDecoder("windows-1252");

    const html = decoder.decode(buffer);

    if (html.includes('value="login"')) return abrirAbaConsultas();
    if (html.includes('*CPF inv')) return false;
    if (html.includes('Não existe indivíduo com os critérios informados!</td>')) return false;

    return html;

}

async function buscarListaIndividuosPorNome(nome, mae, nascimento) {
    const response = await fetch(
        `https://www.consultasintegradas.rs.gov.br/csi/csi/INTERFACE/jsp/Individuo_Lista_Nomes_NEW.jsp?TR=on&A66_nome=${nome}&A33_pai=&A33_mae=${mae}&A10_dn1=${nascimento}&A10_dn2=&acao=nome`,
        {
            method: "GET",
            credentials: "include"
        }

    );
    if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
    }

    const buffer = await response.arrayBuffer();

    const decoder = new TextDecoder("windows-1252");

    const html = decoder.decode(buffer);

    if (html.includes('value="login"')) return abrirAbaConsultas();
    if (!html.includes("parent.oAcoes.escreveSubTitulo(' - Recuperou <b>")) return false;
    if (html.includes('Não existe indivíduo com os critérios informados!</td>')) return false;

    return html;
}

function normalizarDadosIndividuo(html) {
    const resultado = {};

    const nome = html.match(
        /<a href='\+ urlpesq \+'>([^<]+)<\/a>/
    );

    const filiacao = html.match(
        /<\/a>","([^"]+)"/
    );

    const sexo = html.match(
        /","([^"]+)","(\d{2}\/\d{2}\/\d{4})","([^"]+)"/
    );

    if (nome) {
        resultado.nome = nome[1].trim();
    }

    if (filiacao) {
        resultado.filiacao = filiacao[1]
            .replace(/<br>/gi, " ")
            .replace(/&nbsp;/gi, " ")
            .replace(/\s+/g, " ")
            .trim()
            .split(" ");
    }

    if (sexo) {
        resultado.sexo = sexo[1].trim();
        resultado.dataNascimento = sexo[2].trim();
        resultado.cpf = sexo[3]
            .replace(/\D/g, "");
    }

    // RG
    const rg = html.match(
        /N10_rg=(\d+)/
    );

    if (rg) {
        resultado.rg = rg[1];
    }

    // IG
    const ig = html.match(
        /N8_ig=(\d+)/
    );

    if (ig) {
        resultado.ig = ig[1];
    }
    return resultado;
}

function normalizarDadosBasicos(html) {

    function obterValor(rotulo) {
        const regex = new RegExp(
            rotulo.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') +
            '\\s*:?\\s*<span[^>]*class=["\']LabelVisSecund["\'][^>]*>(.*?)</span>',
            'is'
        );

        const match = html.match(regex);

        if (!match) return null;

        return match[1]
            .replace(/<[^>]+>/g, '')
            .replace(/&nbsp;/gi, ' ')
            .replace(/&amp;/gi, '&')
            .replace(/\s+/g, ' ')
            .trim();
    }

    return {
        rg: obterValor('RG/RS') || obterValor('RG'),
        nome: obterValor('Nome'),
        nomeSocial: obterValor('Nome Social'),
        paiMae: obterValor('Pai/Mãe'),
        naturalidade: obterValor('Naturalidade'),
        dataNascimento: obterValor('Data Nascimento'),
        docOrigem: obterValor('Doc.Origem'),
        matricula: obterValor('Matrícula'),
        cpf: obterValor('CPF').replace('/', '-'),
        pisPasep: obterValor('PIS/PASEP'),
        altura: obterValor('Altura'),
        corPele: obterValor('Cor pele'),
        corOlhos: obterValor('Cor olhos'),
        tatuagens: obterValor('Tatuagens'),
        inquerito: obterValor('Inquérito'),
        tc: obterValor('TC'),
        endereco: obterValor('Endereço'),
        bairro: obterValor('Bairro'),
        municipioUf: obterValor('Município / UF'),
        nacionalidade: obterValor('Nacionalidade'),
        sexo: obterValor('Sexo'),
        estadoCivil: obterValor('Est. Civil'),
        digitais: obterValor('Digitais'),
        secao: obterValor('Seção')
    };
}

async function buscarDadosBasicos(dados) {
    console.log(dados);
    const baseUrl = "https://www.consultasintegradas.rs.gov.br/csi/csi/INTERFACE/jsp/Individuo_Consulta_DadosBasicos_NEW.jsp";

    // Monta a Query String com os parâmetros informados (com valores padrão vazios ou específicos)
    const queryParams = new URLSearchParams({
        "N1_tp_cons_rgig": dados.tpConsRgig || "1",
        "N10_rg": dados.rg || "",
        "N_cpf": dados.cpf || "",
        "N_rgCpf": dados.rgCpf || "",
        "N8_ig": dados.ig || "",
        "A1_cond": dados.cond || "N",
        "A1_ocor": dados.ocor || "S",
        "A1_pp": dados.pp || "S",
        "A1_ba": dados.ba || "N",
        "A66": dados.nome || "",
        "N4_nropag": dados.nropag || "1"
    });

    const urlFinal = `${baseUrl}?${queryParams.toString()}`;

    try {
        const resposta = await fetch(urlFinal, {
            method: "GET",
            headers: {
                "accept": "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8,application/signed-exchange;v=b3;q=0.7",
                "accept-language": "pt-BR,pt;q=0.9,en-US;q=0.8,en;q=0.7",
                "cache-control": "no-cache",
                "pragma": "no-cache",
                "upgrade-insecure-requests": "1",
                "sec-fetch-dest": "frame",
                "sec-fetch-mode": "navigate",
                "sec-fetch-site": "same-origin"
            },
            referrer: dados.referrer || "https://www.consultasintegradas.rs.gov.br/csi/csi/INTERFACE/jsp/Individuo_Lista_Nomes_NEW.jsp?TR=on&acao=cpf",
            mode: "cors",
            credentials: "include" // Essencial para enviar o cookie de sessão (JSESSIONID)
        });

        if (!resposta.ok) {
            throw new Error(`Erro na consulta CSI: HTTP ${resposta.status} - ${resposta.statusText}`);
        }

        const buffer = await resposta.arrayBuffer();

        // Decodificação para lidar com a acentuação padrão de sistemas legados
        const decoder = new TextDecoder("windows-1252");
        return decoder.decode(buffer);

    } catch (erro) {
        console.error("Falha ao executar a busca de dados básicos (GET):", erro);
        throw erro;
    }
}

async function buscarOcorrencias(ig) {
    const url =
        `https://www.consultasintegradas.rs.gov.br/csi/csi/INTERFACE/jsp/Individuo_Consulta_Ocorrencia_NEW.jsp?N8_ig=${encodeURIComponent(ig)}`;

    const response = await fetch(url, {
        method: "GET",
        credentials: "include",
        cache: "no-store"
    });

    if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
    }

    const buffer = await response.arrayBuffer();

    const decoder = new TextDecoder("windows-1252");
    const dados = decoder.decode(buffer);
    return dados;


}

function extrairOcorrencias(html) {
    const ocorrenciasCruas = html.split(
        `parametros = '?N_orgao`);
    const ocorrencias = ocorrenciasCruas.map(item => {
        if (!item.match(/ration:none">([^<]+)<\/td>/)) return null;
        const qualificacao = item.match(/ration:none">([^<]+)<\/td>/)[1];
        const tipificacao = item.match(/<br>&nbsp;&nbsp;([^<]+)"\)\);/i)?.[1].trim();
        const data = item.match(/\b\d{2}\/\d{2}\/\d{4}\s+\d{2}:\d{2}\b/)?.[0];
        return { qualificacao, tipificacao, data };
    }).filter(Boolean);
    return ocorrencias;
}


function limparHtml(texto) {
    return texto
        .replace(/<[^>]+>/g, " ")
        .replace(/&nbsp;/gi, " ")
        .replace(/&amp;/gi, "&")
        .replace(/&lt;/gi, "<")
        .replace(/&gt;/gi, ">")
        .replace(/\s+/g, " ")
        .trim();
}

async function buscarImagem(rg) {
    // 1. Ajuste no parâmetro chave para incluir a estrutura correta ("1P2")
    const url = `https://www.consultasintegradas.rs.gov.br/csi/csi/INTERFACE/jsp/Imagem.jsp?modulo=IND&chave=${encodeURIComponent(rg)}1P2`;

    // 2. Referrer dinâmico exigido pela validação da sessão do sistema
    const referrerUrl = `https://www.consultasintegradas.rs.gov.br/csi/csi/INTERFACE/jsp/Individuo_Consulta_Imagem2_NEW.jsp?N10_rg=${encodeURIComponent(rg)}&A1_tipo=1&acao=consulta&funcao=apos2006`;

    const resposta = await fetch(url, {
        method: "GET",
        headers: {
            "accept": "image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8",
            "cache-control": "no-cache",
            "pragma": "no-cache",
            "sec-fetch-dest": "image",
            "sec-fetch-mode": "cors",
            "sec-fetch-site": "same-origin"
        },
        referrer: referrerUrl,
        credentials: "include",
        cache: "no-store"
    });

    if (!resposta.ok) {
        throw new Error(`Erro ao buscar imagem: HTTP ${resposta.status}`);
    }

    // 3. Validação do tipo do conteúdo retornado
    const contentType = resposta.headers.get("content-type");
    if (contentType && contentType.includes("text/html")) {
        return null;
    }

    const blob = await resposta.blob();
    return await blobParaBase64(blob);
}

function blobParaBase64(blob) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => resolve(reader.result);
        reader.onerror = reject;
        reader.readAsDataURL(blob);
    });
}

function base64ToFile(base64, fileName) {
    const [meta, data] = base64.split(",");
    const mime = meta.match(/:(.*?);/)[1];

    const bytes = atob(data);
    const array = new Uint8Array(bytes.length);

    for (let i = 0; i < bytes.length; i++) {
        array[i] = bytes.charCodeAt(i);
    }

    return new File([array], fileName, { type: mime });
}
let TABID;
let MODALID;
function abrirAbaConsultas() {// Seu fluxo principal:
    chrome.tabs.query({ currentWindow: true }, (tabs) => {
        const targetTab = tabs.find(tab => tab.title && tab.title.includes('CSI - Consultas'));
        const dados = { mensagem: "Consulta realizada", horario: new Date().toLocaleTimeString() };

        if (targetTab) {
            chrome.tabs.update(targetTab.id, { active: true }, () => {
                injetarConteudo(targetTab.id, dados);
                chrome.tabs.reload(targetTab.id); // Recarrega a aba
            });
        } else {
            chrome.tabs.create({ url: "https://www.consultasintegradas.rs.gov.br/csi/index.jsp" }, (novaTab) => {
                injetarConteudo(novaTab.id, dados);
            });
        }
    });
}

function injetarConteudo(tabId) {
    const listener = (id, changeInfo) => {
        if (id === tabId && changeInfo.status === "complete") {
            // Remove o listener para não rodar novamente em navegações futuras
            chrome.tabs.onUpdated.removeListener(listener);

            // Injeta o script na página
            chrome.scripting.executeScript({
                target: { tabId: tabId },
                func: () => {
                    // CÓDIGO EXECUTADO NO CONTEXTO DA PÁGINA (DOM)
                    // Exemplo: inserindo um texto ou preenchendo um campo
                    const container = document.body;
                    if (container) {
                        localStorage.setItem('retornarInfoseg', true);
                    }
                }
            });
        }
    };

    chrome.tabs.onUpdated.addListener(listener);
}

function ajustarDadosIndividuo(texto) {
    try {
        if (!texto.cpf && !texto.includes('CPF:')) return false;
        let dados;
        if (!texto.cpf) dados = Object.fromEntries(
            (texto
                .replaceAll('&nbsp;', '')
                .split('BÁSICOS:*<br>')[1] || texto)
                .split('<br><br>')[0]
                .split('<br>')
                .map(linha => {
                    if (!linha.includes(':')) return ['', ''];
                    const [key, value] = linha.split(':');
                    return [
                        key.trim(),
                        value.trim().replace('   ', ' ') || ''
                    ];
                })
        );

        if (texto.cpf) dados = {
            ...texto,
            CPF: texto.cpf,
            Naturalidade: texto.naturalidade,
            'Cor da pele': texto.corPele,
            Sexo: texto.sexo,
            Nacionalidade: texto.nacionalidade
        }
        if (dados.CPF == '') return false;
        dados.CPF = dados.CPF.replaceAll('/', '-');
        dados.Naturalidade = dados.Naturalidade ? (`${dados.Naturalidade.substring(0, dados.Naturalidade.length - 2)} - ${dados.Naturalidade.substr(-2)}`).toUpperCase() : '';
        dados['Cor da pele'] = dados['Cor da pele'] ? (dados['Cor da pele'].substring(0, dados['Cor da pele'].length - 1) + 'O').toUpperCase() : '';
        if (dados['Cor da pele'] == 'PRETO') dados['Cor da pele'] = 'NEGRO';
        if (dados['Cor da pele'] == 'MULATO') dados['Cor da pele'] = 'NEGRO';
        dados.Sexo = dados.Sexo.toUpperCase();
        dados.Nacionalidade = cidadeEhDoBrasil(dados.Naturalidade) ? 'BRASIL' : '';
        return dados;
    } catch (erro) {
        console.error("Erro ao acessar área de transferência:", erro);
        return false;
    }
}

function cidadeEhDoBrasil(texto) {

    const ufs = [
        'AC', 'AL', 'AP', 'AM', 'BA', 'CE', 'DF', 'ES',
        'GO', 'MA', 'MT', 'MS', 'MG', 'PA', 'PB', 'PR',
        'PE', 'PI', 'RJ', 'RN', 'RS', 'RO', 'RR', 'SC',
        'SP', 'SE', 'TO'
    ];

    const match = texto.match(/\s-\s([A-Z]{2})$/);

    if (!match) return false;

    return ufs.includes(match[1]);
}

async function verificarExistenciaIndividuoBanco(dados) {
    if (!dados) return false;
    const cpf = dados.CPF || dados.cpf;
    try {
        const response = await fetch(
            "https://sentry.procempa.com.br/web/individual/list",
            {
                method: "POST",
                credentials: "include",
                headers: {
                    "content-type": "application/json"
                },
                body: JSON.stringify({
                    filters: [
                        {
                            schema: "reference.individuals",
                            id: 8,
                            name: "cpf",
                            json: "data",
                            text: "CPF",
                            checked: true,
                            defaultChecked: true,
                            inputCls: "cpf",
                            value: cpf
                        }
                    ],
                    imageMode: false,
                    photoFace: false,
                    phoneticSearch: false,
                    perPage: "9",
                    page: 1
                })
            }
        );
        if (!response) {
            console.log('deslogado')
            return 'deslogado';
        }

        const resultado = await response.json();
        const individuoExiste = resultado.data.list.total == 0 ? false : true;
        if (individuoExiste) {
            chrome.tabs.create({
                url: `https://sentry.procempa.com.br/web/individual/${cpf.replace(/\D/g, "")}/edit`,
                active: false
            });
        }
        return individuoExiste;
    } catch (erro) {
        console.error("Erro ao buscar indivíduo:", erro);
        return 'deslogado';
    }


}

async function criarIndividuo(dados, img) {

    const fd = new FormData();
    const cpf = dados.CPF || dados.cpf;
    fd.append("cpf", cpf);
    fd.append("name", dados.Nome || dados.nome);

    fd.append("rg", dados.RG || dados.rg || "");
    fd.append("emitterRg", "SSP");
    fd.append("criminalRg", "");
    fd.append("cnh", "");

    fd.append("socialName", "");
    fd.append("nickname", "");

    fd.append("dtBirth", dados.Nascimento || dados.dataNascimento || "");
    fd.append("sex", dados.Sexo || dados.sexo || "");

    fd.append("color", dados['Cor da pele'] || dados.corPele || "");

    fd.append("maritalStatus", "");
    fd.append("nationality", dados.Nacionalidade || dados.nacionalidade || "");
    fd.append("cityOfBirth", dados.Naturalidade || dados.municipioUf || "");

    fd.append("mother", dados.mae || dados['Nome da mãe'] || dados.paiMae?.split('/')?.[1] || "");
    fd.append("father", dados['Nome do pai'] || dados.paiMae?.split('/')?.[0] || "");

    fd.append("height", "");
    fd.append("roleCrime", "");
    fd.append("socialNetwork", "");
    fd.append("occupation", "");
    fd.append("information", "");
    if (img) {
        const foto = base64ToFile(img, "foto.jpg");

        fd.append("face", foto, "foto.jpg");
    }


    fd.append("irw", "[]");
    fd.append("addresses", "[]");
    fd.append("articles", "[]");
    fd.append("phones", "[]");

    fd.append("removeImage", "false");

    try {
        const response = await fetch(
            "https://sentry.procempa.com.br/web/individual",
            {
                method: "POST",
                credentials: "include",
                body: fd
            }
        );
        const texto = await response.text();

        console.log(response.status);
        console.log(texto);

        if (!response.ok) {
            throw new Error(`HTTP ${response.status}: ${texto}`);
        }
        chrome.tabs.create({
            url: `https://sentry.procempa.com.br/web/individual/${cpf.replace(/\D/g, "")}/edit`,
            active: false
        });
    } catch (erro) {
        console.error("Erro ao cadastrar indivíduo:", erro);
    }
}

async function buscarIdFotoSentry(cpf) {
    const response = await fetch(`https://sentry.procempa.com.br/web/individual/${cpf}`, {
        method: "GET",
        mode: "cors",
        credentials: "include",
        headers: {
            "accept": "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8",
            "cache-control": "no-cache",
            "pragma": "no-cache"
        }
    });

    if (!response.ok) {
        throw new Error(`Erro ${response.status}`);
    }

    const dados = await response.json();
    if (!dados) return false;
    const anexo = JSON.parse(dados.data).attachs;
    if (!anexo || !anexo.length) return false;
    console.log(anexo);
    const id = anexo[0].attachId;
    return id;
}

async function buscarFotoSentry(id) {
    const response = await fetch(`https://sentry.procempa.com.br/keeper/ged/attach/${id}`, {
        method: "GET",
        mode: "cors",
        credentials: "include",
        headers: {
            "accept": "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8",
            "cache-control": "no-cache",
            "pragma": "no-cache"
        }
    });

    if (!response.ok) {
        throw new Error(`Erro ${response.status}`);
    }

    // 3. Validação do tipo do conteúdo retornado
    const contentType = response.headers.get("content-type");
    if (contentType && contentType.includes("text/html")) {
        return null;
    }

    const blob = await response.blob();
    console.log(blob);
    return await blobParaBase64(blob);
}


async function buscarNumBAs(cpf) {
    const response = await fetch(`https://sentry.procempa.com.br/web/individual/${cpf}/edit`, {
        method: "GET",
        mode: "cors",
        credentials: "include",
        headers: {
            "accept": "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8",
            "cache-control": "no-cache",
            "pragma": "no-cache"
        }
    });

    if (!response.ok) {
        throw new Error(`Erro ${response.status}`);
    }

    const html = await response.text();

    const bos = [];

    const regex = /\/web\/bos\/([\d-]+)\/edit/g;

    let match;

    while ((match = regex.exec(html)) !== null) {
        bos.push(match[1]);
    }
    return bos;
}
async function buscarBO(numeroBO, cpf) {
    try {
        const response = await fetch(
            `https://sentry.procempa.com.br/web/bos/getBo/${numeroBO}`,
            {
                method: "GET",
                mode: "cors",
                credentials: "include",
                headers: {
                    "accept": "application/json, text/plain, */*",
                    "accept-language": "pt-BR,pt;q=0.9,en-US;q=0.8,en;q=0.7",
                    "cache-control": "no-cache",
                    "pragma": "no-cache"
                },
                referrer: `https://sentry.procempa.com.br/web/bos/${numeroBO}/edit`
            }
        );

        if (!response.ok) {
            throw new Error(`Erro ${response.status}`);
        }
        const dados = await response.json();
        const natureza = JSON.parse(dados.data.reason)[0].name;
        const dataOcorrencia = JSON.parse(dados.data.data).occurrenceData.dtFact;
        const dicCondicoes = {
            'VICTIM': 'Vítima',
            'AUTHOR': 'Autor',
            'APPROACHED': 'Abordado',
            'JUVENILE_OFFENDER': 'Menor infrator',
            'ARRESTED': 'Preso',
            'ASCERTAINED': 'Averiguado',
            'REQUESTER': 'Solicitante',
            'STREET_SITUATION': 'Morador de Rua'
        };
        const condicao = JSON.parse(dados.data.data).individualList.find(individuo => individuo.cpf == cpf).conditions[0];
        const condicaoFormatada = dicCondicoes[condicao] || 'Outro';
        const resultadoObj = {
            numeroBO,
            natureza,
            dataOcorrencia,
            condicaoFormatada
        };
        return resultadoObj;
    } catch (erro) {
        console.error("Erro ao buscar BO:", erro);
        return null;
    }
}

/**
 * 1. Acessa a página inicial do módulo e extrai o ViewState e o windowId dinamicamente.
 */
async function carregarPaginaVeiculo() {
    const url = "https://www.consultasintegradas.rs.gov.br/csi/mod-veiculo/veiculo.xhtml";

    const response = await fetch(url, {
        method: "GET",
        headers: {
            "accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
            "accept-language": "pt-BR,pt;q=0.9",
            "cache-control": "no-cache",
            "pragma": "no-cache"
        },
        mode: "cors",
        credentials: "include"
    });

    if (!response.ok) throw new Error(`Erro HTTP ao carregar a página: ${response.status}`);
    const htmlText = await response.text();

    const viewStateMatch = htmlText.match(/name="javax\.faces\.ViewState"[^>]*value="([^"]+)"/);
    if (!viewStateMatch) throw new Error("ViewState não encontrado.");

    const windowIdMatch = htmlText.match(/windowId=([^"&]+)/);

    return {
        viewState: viewStateMatch[1],
        windowId: windowIdMatch ? windowIdMatch[1] : "201"
    };
}

/**
 * 2. Envia a requisição POST para consultar a placa.
 */
async function consultarVeiculoPorPlaca(placa, viewState, windowId) {
    const url = `https://www.consultasintegradas.rs.gov.br/csi/mod-veiculo/veiculo.xhtml?windowId=${windowId}`;

    const bodyData = new URLSearchParams({
        "form": "form",
        "form:ok": "",
        "form:cboPesquisa_focus": "",
        "form:cboPesquisa_input": "1",
        "form:txtPlaca": placa,
        "javax.faces.ViewState": viewState
    });

    const response = await fetch(url, {
        method: "POST",
        headers: {
            "content-type": "application/x-www-form-urlencoded",
            "cache-control": "no-cache"
        },
        body: bodyData.toString(),
        mode: "cors",
        credentials: "include"
    });

    if (!response.ok) throw new Error("Erro na consulta da placa.");
    const htmlText = await response.text();

    const viewStateMatch = htmlText.match(/name="javax\.faces\.ViewState"[^>]*value="([^"]+)"/);
    return viewStateMatch ? viewStateMatch[1] : viewState;
}

/**
 * 3. Seleciona o primeiro registro da lista de veículos.
 */
async function abrirDetalhesVeiculo(viewState, windowId) {
    const url = `https://www.consultasintegradas.rs.gov.br/csi/mod-veiculo/veiculo.xhtml?windowId=${windowId}`;

    const bodyData = new URLSearchParams({
        "form": "form",
        "form:lista_rppDD": "20",
        "form:lista_scrollState": "0,0",
        "javax.faces.ViewState": viewState,
        "form:lista:0:j_idt118": "form:lista:0:j_idt118"
    });

    const response = await fetch(url, {
        method: "POST",
        headers: { "content-type": "application/x-www-form-urlencoded" },
        body: bodyData.toString(),
        mode: "cors",
        credentials: "include"
    });

    if (!response.ok) throw new Error("Erro ao abrir os detalhes do veículo.");
    const htmlText = await response.text();

    const viewStateMatch = htmlText.match(/name="javax\.faces\.ViewState"[^>]*value="([^"]+)"/);
    return viewStateMatch ? viewStateMatch[1] : viewState;
}

/**
 * 4. Simula a troca de aba via AJAX para cada seção do veículo.
 */
async function carregarAba(viewState, windowId, tabIndex) {
    const url = `https://www.consultasintegradas.rs.gov.br/csi/mod-veiculo/veiculo.xhtml?windowId=${windowId}`;

    const abasIds = [
        "form:tabs:abaDadosBasicos",     // 0
        "form:tabs:abaProprietario",     // 1
        "form:tabs:abaRestricoes",       // 2
        "form:tabs:abaObrigacoes",       // 3
        "form:tabs:abaInfracoes",        // 4
        "form:tabs:abaOcorrencias"       // 5
    ];

    const abaAlvo = abasIds[tabIndex];

    const bodyData = new URLSearchParams({
        "javax.faces.partial.ajax": "true",
        "javax.faces.source": "form:tabs",
        "javax.faces.partial.execute": "form:tabs",
        "javax.faces.partial.render": "form:tabs",
        "javax.faces.behavior.event": "tabChange",
        "javax.faces.partial.event": "tabChange",
        "form:tabs_contentLoad": "true",
        "form:tabs_newTab": abaAlvo,
        "form:tabs_tabindex": tabIndex.toString(),
        "form:tabs_activeIndex": tabIndex.toString(),
        "form:tabs_scrollState": "0",
        "javax.faces.ViewState": viewState
    });

    // Parâmetros específicos para paginação de tabelas do PrimeFaces
    if (tabIndex === 4) {
        bodyData.append("form:tabs:listaInfra_rppDD", "20");
        bodyData.append("form:tabs:listaInfra_scrollState", "0,0");
    } else if (tabIndex === 5) {
        bodyData.append("form:tabs:listaOcor_rppDD", "20");
        bodyData.append("form:tabs:listaOcor_scrollState", "0,0");
    }

    const response = await fetch(url, {
        method: "POST",
        headers: {
            "content-type": "application/x-www-form-urlencoded; charset=UTF-8",
            "faces-request": "partial/ajax",
            "x-requested-with": "XMLHttpRequest"
        },
        body: bodyData.toString(),
        mode: "cors",
        credentials: "include"
    });

    if (!response.ok) throw new Error(`Erro ao carregar a aba ${tabIndex}`);
    const xmlText = await response.text();

    const viewStateMatch = xmlText.match(/<update id="j_id1:javax\.faces\.ViewState:\d+"><!\[CDATA\[([^\]]+)\]\]><\/update>/);
    const novoViewState = viewStateMatch ? viewStateMatch[1] : viewState;

    return { xml: xmlText, viewState: novoViewState };
}

/**
 * 5. Extração de texto baseada em Regex (Independente de DOM/document).
 */
function extrairLinhasTexto(xmlContent) {
    let limpo = xmlContent
        .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, "")
        .replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, "")
        .replace(/<\!\[CDATA\[|\]\]>/g, "")
        .replace(/<[^>]+>/g, "\n");

    return limpo
        .split("\n")
        .map(linha => linha.trim())
        .filter(linha => linha.length > 0 && !linha.includes("SSP-CSI"));
}

/**
 * Normaliza strings para chaves em snake_case limpas (sem acentos).
 */
function normalizarChave(texto) {
    return texto
        .slice(0, -1)
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, "_");
}

/**
 * Parser especializado para a aba de Infrações.
 */
function processarAbaInfracoes(linhas) {
    const lixoIgnorar = [
        "Dados Básicos", "Proprietário", "Restrições", "Obrigações", "Infrações",
        "Características Especiais", "Ocorrências", "Rows Per Page", "20", "50", "100",
        "F", "P", "1", "N", "E", "Data Hora / Descrição / Condutor", "órgão / Valor / CNH",
        "Série / Local / Proprietário", "Infração / Situação / CPF CNPJ Propr"
    ];

    const linhasUteis = linhas.filter(l =>
        l && !lixoIgnorar.includes(l) &&
        !l.includes("Exibindo de") &&
        !/^-?\d+:-?\d+$/.test(l)
    );

    if (linhasUteis.length === 0 || linhasUteis.some(l => l.includes("não possui"))) {
        return { total_registros: 0, lista: [] };
    }

    const registros = [];
    for (let i = 0; i < linhasUteis.length; i += 6) {
        if (i + 5 < linhasUteis.length) {
            registros.push({
                data_hora: linhasUteis[i] || "",
                descricao: linhasUteis[i + 1] || "",
                condutor: linhasUteis[i + 2] || "",
                orgao: linhasUteis[i + 3] || "",
                valor: linhasUteis[i + 4] || "",
                local_serie: linhasUteis[i + 5] || "",
                situacao: linhasUteis[i + 6] || "Pendente"
            });
        }
    }

    return { total_registros: registros.length, lista: registros };
}

/**
 * Parser especializado para a aba de Ocorrências.
 */
function processarAbaOcorrencias(linhas) {
    const lixoIgnorar = [
        "Dados Básicos", "Proprietário", "Restrições", "Obrigações", "Infrações",
        "Características Especiais", "Ocorrências", "Rows Per Page", "20", "50", "100",
        "F", "P", "1", "N", "E",
        "Nro / Ano / órgão", "Data Comunicação", "Placa", "Local", "Data / Fato"
    ];

    const linhasUteis = linhas.filter(l => {
        if (!l) return false;
        if (lixoIgnorar.includes(l)) return false;
        if (l.includes("Exibindo de")) return false;
        if (/^-?\d+:-?\d+$/.test(l)) return false;
        return true;
    });

    if (linhasUteis.length === 0 || linhasUteis.some(l => l.includes("não possui") || l.includes("Nenhuma ocorrência"))) {
        return { total_registros: 0, lista: [] };
    }

    const ocorrencias = [];
    let i = 0;
    while (i < linhasUteis.length) {
        if (linhasUteis[i].includes("/") && /\d+\s*\/\s*\d+/.test(linhasUteis[i])) {
            ocorrencias.push({
                nro_ano_orgao: linhasUteis[i] || "",
                data_comunicacao: linhasUteis[i + 1] || "",
                placa: linhasUteis[i + 2] || "",
                local: linhasUteis[i + 3] || "",
                data_fato: linhasUteis[i + 4] || "",
                descricao_fato: linhasUteis[i + 6] || ""
            });
            i += 6;
        } else {
            i++;
        }
    }

    return { total_registros: ocorrencias.length, lista: ocorrencias };
}

/**
 * 6. Transforma os dados brutos de acordo com o tipo de aba.
 */
function transformarArrayEmObjetoLimpo(linhas, nomeAba) {
    if (nomeAba === "infracoes") {
        return processarAbaInfracoes(linhas);
    }
    if (nomeAba === "ocorrencias") {
        return processarAbaOcorrencias(linhas);
    }

    const resultado = {};
    const lixoParaDescartar = [
        "Dados Básicos", "Proprietário", "Restrições", "Obrigações", "Infrações",
        "Características Especiais", "Ocorrências", "Rows Per Page", "20", "50", "100",
        "F", "P", "1", "N", "E"
    ];

    let i = 0;
    while (i < linhas.length) {
        let linhaAtual = linhas[i];

        if (
            !linhaAtual ||
            lixoParaDescartar.includes(linhaAtual) ||
            linhaAtual.includes("Dados BásicosProprietário") ||
            /^-?\d+:-?\d+$/.test(linhaAtual)
        ) {
            i++;
            continue;
        }

        if (linhaAtual.endsWith(":")) {
            const chave = normalizarChave(linhaAtual);
            const proximaLinha = linhas[i + 1];

            if (proximaLinha && !proximaLinha.endsWith(":") && !lixoParaDescartar.includes(proximaLinha)) {
                resultado[chave] = proximaLinha.trim();
                i += 2;
            } else {
                resultado[chave] = "";
                i++;
            }
        } else {
            const chaveInfo = `info_${Object.keys(resultado).length + 1}`;
            resultado[chaveInfo] = linhaAtual.trim();
            i++;
        }
    }

    return resultado;
}

async function executarAutomacaoCompletaJson(placa) {
    const estaLogado = await verificarLoginConsultasIntegradas();
    if (!estaLogado) {
        abrirAbaConsultas();
        return 'deslogado';
    }
    try {
        console.log("Iniciando consulta para a placa:", placa.toUpperCase());
        let { viewState, windowId } = await carregarPaginaVeiculo();

        viewState = await consultarVeiculoPorPlaca(placa, viewState, windowId);
        viewState = await abrirDetalhesVeiculo(viewState, windowId);

        const nomesAbas = ["dados_basicos", "proprietario", "restricoes", "obrigacoes", "infracoes", "ocorrencias"];
        let relatorioJson = {
            placa: placa.toUpperCase(),
            data_consulta: new Date().toISOString(),
            detalhes: {}
        };

        for (let i = 0; i < nomesAbas.length; i++) {
            try {
                console.log(`Coletando aba: ${nomesAbas[i]}...`);
                const resAba = await carregarAba(viewState, windowId, i);
                viewState = resAba.viewState;

                const linhasBrutas = extrairLinhasTexto(resAba.xml);
                relatorioJson.detalhes[nomesAbas[i]] = transformarArrayEmObjetoLimpo(linhasBrutas, nomesAbas[i]);
            } catch (err) {
                relatorioJson.detalhes[nomesAbas[i]] = { erro: err.message };
            }
        }

        console.log("Fluxo concluído com sucesso!");
        return relatorioJson;

    } catch (error) {
        console.error("Erro crítico na automação:", error.message);
        throw error;
    }
}

async function enviarDadosParaWhatsApp() {
    // 1. Busca as abas na janela atual
    const tabs = await chrome.tabs.query({ currentWindow: true });
    const targetTab = tabs.find(tab => tab.title && tab.title.includes('WhatsApp'));

    if (!targetTab) {
        console.warn("Aba do WhatsApp não encontrada.");
        return;
    }

    // 2. Ativa a aba encontrada
    await chrome.tabs.update(targetTab.id, { active: true });

    // 3. Busca ambos os dados do storage em uma única chamada
    const data = await chrome.storage.local.get(['imagem_consulta', 'dados_consulta']);
    const imagem = data.imagem_consulta;
    const dadosConsulta = data.dados_consulta;

    // 4. Remove as chaves do storage
    await chrome.storage.local.remove(['imagem_consulta', 'dados_consulta']);

    // 5. Envia a mensagem usando o ID da aba (targetTab.id)
    await chrome.tabs.sendMessage(targetTab.id, {
        action: "consultaDados",
        imagem: imagem,
        dadosConsulta: dadosConsulta
    });
}


chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message.action === "consultarIndividuo") {
        TABID = sender.tab.id;
        MODALID = message.modalId
        buscarConsulta(message.dados)
            .then((dados) => {
                if (sender.tab && sender.tab.id) {
                    if (dados == 'deslogado') return;
                    if (!dados.basicos) {
                        return chrome.tabs.sendMessage(
                            sender.tab.id, // <-- Correção aqui
                            {
                                action: "respostaConsultarIndividuo",
                                sucesso: false,
                                bas: dados.bas,
                                foto: dados.foto,
                                modalId: message.modalId
                            }
                        );
                    }
                    chrome.tabs.sendMessage(
                        sender.tab.id, // <-- Correção aqui
                        {
                            action: "respostaConsultarIndividuo",
                            sucesso: true,
                            dados: dados,
                            modalId: message.modalId
                        }
                    );
                }
            })
            .catch((erro) => {
                console.error(erro);

                chrome.tabs.sendMessage(
                    sender.tab.id, // <-- Correção aqui
                    {
                        action: "respostaConsultarIndividuo",
                        sucesso: false,
                        erro: erro.message,
                        modalId: message.modalId
                    }
                );
            });

        return true;
    }
    if (message.action === "consultarPlaca") {
        TABID = sender.tab.id;
        MODALID = message.modalId
        executarAutomacaoCompletaJson(message.placa)
            .then((dados) => {
                if (sender.tab && sender.tab.id) {
                    if (dados == 'deslogado') return;
                    if (!dados.detalhes.dados_basicos) {
                        return chrome.tabs.sendMessage(
                            sender.tab.id,
                            {
                                action: "respostaConsultarPlaca",
                                sucesso: false,
                                modalId: message.modalId
                            }
                        );
                    }
                    chrome.tabs.sendMessage(
                        sender.tab.id,
                        {
                            action: "respostaConsultarPlaca",
                            sucesso: true,
                            dados: dados,
                            modalId: message.modalId
                        }
                    );
                }
            })
            .catch((erro) => {
                console.error(erro);

                chrome.tabs.sendMessage(
                    sender.tab.id,
                    {
                        action: "respostaConsultarPlaca",
                        sucesso: false,
                        erro: erro.message,
                        modalId: message.modalId
                    }
                );
            });

        return true;
    }

    if (message.action === "retornarInfoseg") {
        chrome.tabs.sendMessage(
            TABID,
            {
                action: "refazerSolicitacao",
                modalId: MODALID
            }
        );
        chrome.tabs.update(TABID, { active: true });
    }

    if (message.action === "verificarIndividuoSentry") {
        buscarDadosSentry(message.data, message.foto)
            .then((dados) => {
                chrome.tabs.sendMessage(
                    sender.tab.id, // <-- Correção aqui
                    {
                        action: "respostaIndividuoSentry",
                        sucesso: true,
                        dados: dados
                    }
                );
            });
    }
});
