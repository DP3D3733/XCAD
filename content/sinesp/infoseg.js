inserirBotaoConsultar();

function inserirBotaoConsultar() {
    setInterval(() => {

        const modais = document.querySelectorAll(
            `div[title="Detalhes da Pessoa Física"]:not(:has(.botao-consultar-ocorrencias)),
            div[title="Detalhes do Veículo"]:not(:has(.botao-consultar-ocorrencias))`
        );

        modais.forEach((modal) => {

            const button = document.createElement('button');

            button.className =
                'btn btn-sm btn-primary botao-consultar-ocorrencias';
            

            button.innerText = 'Consultar Ocorrências';

            if (modal.title == 'Detalhes da Pessoa Física') button.addEventListener('click', (event) => consultarOcorrenciasPessoa(event.currentTarget));
            if (modal.title == 'Detalhes do Veículo') button.addEventListener('click', (event) => consultarOcorrenciasVeiculares(event.currentTarget));

            modal.insertAdjacentElement('afterbegin', button);
        });

    }, 500);
}

function inserirBotaoCopiar(botaoConsultar) {
    if (botaoConsultar.parentNode.querySelector('button.botao-copiar-ocorrencias')) return;
    const button = document.createElement('button');

    button.innerText = 'Copiar';

    button.className =
        'btn btn-sm btn-primary botao-copiar-ocorrencias';
    button.style.marginLeft = '6px';

    button.addEventListener('click', (event) => copiarOcorrencias(event.currentTarget));

    botaoConsultar.insertAdjacentElement('afterend', button);
}

function inserirBotaoEnviarWhatsApp(botaoConsultar) {
    if (botaoConsultar.parentNode.querySelector('button.botao-whatsapp-ocorrencias')) return;
    const button = document.createElement('button');

    button.innerText = 'Enviar P/ WhatsApp';

    button.className =
        'ml-1 btn btn-sm btn-primary botao-whatsapp-ocorrencias';
    button.style.marginLeft = '6px';

    button.addEventListener('click', (event) => enviarWhatsApp(event.currentTarget));

    botaoConsultar.insertAdjacentElement('afterend', button);
}

function consultarOcorrenciasPessoa(botao) {
    const nome = document.querySelector("#modalD p").innerText;
    const campos = Array.from(botao.parentNode.querySelectorAll('div.form-group'))
        .map(campo => {
            return {
                nome: campo.querySelector('label').innerText,
                valor: campo.querySelector('p').innerText
            }
        });
    const cpf = campos.find(campo => campo.nome == 'CPF')?.valor;
    const mae = campos.find(campo => campo.nome == 'Filiação 1')?.valor;
    const Nascimento = campos.find(campo => campo.nome == 'D. N.')?.valor;
    const naturalidade = campos.find(campo => campo.nome == 'Município - UF')?.valor;
    const sexo = campos.find(campo => campo.nome == 'Sexo')?.valor;

    const dados = {
        nome, cpf, mae, Nascimento, naturalidade, sexo
    }
    const modalId = botao.parentNode.getAttribute('id');
    chrome.runtime.sendMessage({ action: "consultarIndividuo", dados: dados, modalId: modalId });

}

function consultarOcorrenciasVeiculares(botao) {
    const placa = document.querySelector("#modalD p").innerText;
    const modalId = botao.parentNode.getAttribute('id');
    chrome.runtime.sendMessage({ action: "consultarPlaca", placa: placa, modalId: modalId });
}

chrome.runtime.onMessage.addListener((message) => {
    if (message.action === "respostaConsultarIndividuo") {
        mostrarResultadoConsulta(message, 'individuo');
    }
    if (message.action === "respostaConsultarPlaca") {
        console.log(message.dados);
        mostrarResultadoConsulta(message, 'veiculo');
    }
    if (message.action === "refazerSolicitacao") {
        document.getElementById(message.modalId).querySelector('button').click();
    }
});

async function mostrarResultadoConsulta(message, tipo) {
    const modal = document.getElementById(message.modalId);
    if (!modal) return;
    const dados = message.dados;
    console.log(dados);
    let divDados;
    if (!modal.querySelector('div.dados_consulta')) {
        divDados = document.createElement('div');
        divDados.classList.add('dados_consulta');
        modal.querySelector('div.dados_consulta') ? modal.querySelector('div.dados_consulta').insertAdjacentElement('afterend', divDados) : modal.querySelector('button').insertAdjacentElement('afterend', divDados);
    }
    divDados = modal.querySelector('div.dados_consulta');

    console.log(message);
    if (!message.sucesso) {
        const dadosInfoseg = buscarDadosInfoseg(modal);
        await verificarMandado(dadosInfoseg.cpf, divDados);
        if (message.bas) mostrarBAs(message.bas, divDados);
        mostrarFoto(message.foto || '', divDados);
        mostrarDadosBasicos(dadosInfoseg, divDados);
        inserirBotaoCopiar(modal.querySelector('button'));
        inserirBotaoEnviarWhatsApp(modal.querySelector('button'));
        return
    }
    if (dados.basicos) { //no indivíduo é dados.basicos, no veículo é dados.detalhes.dados_basicos
        await verificarMandado(dados.basicos.cpf, divDados);
        mostrarFoto(dados.foto, divDados);
        mostrarDadosBasicos(dados.basicos, divDados);
        if (dados.bas) mostrarBAs(dados.bas, divDados);
        mostrarOcorrencias(dados.ocorrencias, divDados);
    }

    if (dados.detalhes?.dados_basicos && Object.keys(dados?.detalhes?.dados_basicos).length) {
        mostrarSituacaoFurtoRoubo(dados.detalhes.restricoes, divDados);
        mostrarDadosBasicos(dados.detalhes.dados_basicos, divDados);
        mostrarDadosProprietario(dados.detalhes.proprietario, divDados, message.modalId);
        mostrarOcorrencias(dados.detalhes.ocorrencias.lista, divDados);
    }

    if (dados.detalhes?.dados_basicos && !Object.keys(dados.detalhes?.dados_basicos).length && tipo == 'veiculo') {
        const dadosInfoseg = buscarDadosInfoseg(modal, tipo);
        mostrarSituacaoFurtoRoubo(dadosInfoseg, divDados);
        mostrarDadosBasicos(dadosInfoseg, divDados);
        mostrarDadosProprietario(dadosInfoseg, divDados,);
        mostrarOcorrencias(null, divDados);
    }

    inserirBotaoCopiar(modal.querySelector('button'));
    inserirBotaoEnviarWhatsApp(modal.querySelector('button'));
}

function mostrarFoto(foto, divDados) {
    if (foto == '' || !foto) return divDados.innerText += `*SEM IMAGENS NO SISTEMA*
    `;
    const imgElement = document.createElement('img');
    imgElement.src = foto;
    const divImg = document.createElement('div');
    divImg.classList.add('sinesp-photo-container');
    divImg.insertAdjacentElement('afterBegin', imgElement);
    divDados.insertAdjacentElement('beforeBegin', divImg);
}


function mostrarSituacaoFurtoRoubo(dados, divDados) {
    if (!dados || dados.restricao != 'Furto/Roubo') return divDados.innerText += `
    *SEM NOVIDADES!*
    `;

    divDados.innerText += `
    *VEÍCULO EM FURTO/ROUBO!*
    `;
}

function mostrarDadosBasicos(dados, divDados) {
    if (!dados) return divDados.innerText += `
    *SEM DADOS BÁSICOS*
    `;
    if (!dados.placa) { //o objeto de indivíduo não tem placa
        divDados.innerText +=
            `
            *DADOS BÁSICOS:*
                Nome: ${dados.nome || ''}
                Nome social: ${dados.nomeSocial || ''}
                Sexo: ${dados.sexo || ''}
                Cor da pele: ${dados.corPele || ''}
                Naturalidade: ${dados.naturalidade || ''}    
                Nascimento: ${dados.dataNascimento || ''}
                Nome da mãe: ${dados.paiMae.includes('/') ? dados.paiMae.split('/')[1] : dados.paiMae}
                Nome do pai: ${dados.paiMae.includes('/') ? dados.paiMae.split('/')[0] : '-'}
                CPF: ${dados.cpf || ''}            
                RG: ${dados.rg || ''}`;
        return;
    }

    divDados.innerText +=
        `
            *DADOS BÁSICOS:*
                Placa: ${dados.placa || ''}
                Chassi: ${dados.chassi || ''}
                Marca: ${dados.marca || ''}
                Cor: ${dados.cor || ''}`;
}

async function mostrarDadosProprietario(dados, divDados, modalId) {
    if (dados.cnpj) return divDados.innerText +=
        `

            *PROPRIETÁRIO:*
                Nome: ${dados.nome || ''}
                CNPJ: ${dados.cnpj || ''}`;

    divDados.innerText +=
        `

            *PROPRIETÁRIO:*
                Nome: ${dados.nome || ''}
                CPF: ${dados.cpf || ''}`

    const dadosIndividuo = await buscarDadosProprietario(dados.cpf);
    console.log(dadosIndividuo);
    if (!dadosIndividuo) return;

    const dadosSolicitacao = {
        nome: dadosIndividuo.nome,
        cpf: dadosIndividuo.cpf,
        mae: dadosIndividuo.nomeMae,
        Nascimento: dadosIndividuo.dataNascimento,
        naturalidade: dadosIndividuo.uf,
        sex: 'Masculino'
    }
    chrome.runtime.sendMessage({ action: "consultarIndividuo", dados: dadosSolicitacao, modalId: modalId });
}

function buscarDadosInfoseg(modal, tipo) {
    const dadosExtraidos = {};

    modal.querySelectorAll('.form-group').forEach(group => {
        const label = group.querySelector('label')?.innerText.trim();
        const valor = group.querySelector('.form-control-static')?.innerText.trim();

        if (label) {
            dadosExtraidos[label] = valor || null;
        }
    });
    console.log(dadosExtraidos);
    if (tipo == 'veiculo') return {
        placa: document.querySelector('#modalD').innerText,
        chassi: dadosExtraidos.Chassi,
        marca: dadosExtraidos['Marca/Modelo'],
        cor: dadosExtraidos.Cor,
        nome: dadosExtraidos['Nome do Proprietário'],
        cpf: dadosExtraidos['CPF/CNPJ do Proprietário'],
        restrição: dadosExtraidos['Roubo/Furto']
    };

    return {
        nome: document.querySelector('#modalD').innerText,
        sexo: dadosExtraidos.Sexo,
        naturalidade: dadosExtraidos['Município - UF'],
        dataNascimento: dadosExtraidos['D. N.'],
        paiMae: dadosExtraidos['Filiação 1'] == 'N/I' ? '' : dadosExtraidos['Filiação 1'],
        cpf: dadosExtraidos.CPF
    }
}

function mostrarOcorrencias(ocorrencias, divDados) {
    if (!ocorrencias || !ocorrencias.length) return divDados.innerText += `

        *SEM OCORRÊNCIAS ENCONTRADAS*
            `;
    divDados.innerText += `

            *OCORRÊNCIAS:* `;
    if (ocorrencias[0].placa) { //se tiver placa no objeto é um veículo
        ocorrencias.forEach(ocorrencia => {
            divDados.innerText += `
            ${ocorrencia.descricao_fato.replace(/[0-9.-]/g, "").replace(/\s+/g, " ").trim()} - ${ocorrencia.data_comunicacao}`;
        });
        return;
    }
    const ocorrenciasDesfavor = {
        'Indiciado por': null,
        'Suspeito de': null,
        'Acusado de': null,
        'Autor de': null,
        'Foragido(a)': null
    }
    ocorrenciasDesfavor['Indiciado por'] = ocorrencias.filter(ocorrencia => ocorrencia.qualificacao == 'Indiciado(a)');
    ocorrenciasDesfavor['Suspeito de'] = ocorrencias.filter(ocorrencia => ocorrencia.qualificacao == 'Suspeito(a)');
    ocorrenciasDesfavor['Acusado de'] = ocorrencias.filter(ocorrencia => ocorrencia.qualificacao == 'Acusado(a)');
    ocorrenciasDesfavor['Autor de'] = ocorrencias.filter(ocorrencia => ocorrencia.qualificacao == 'Autor(a)');
    ocorrenciasDesfavor['Foragido(a)'] = ocorrencias.filter(ocorrencia => ocorrencia.qualificacao == 'Foragido(a)');
    ocorrenciasDesfavor['Adolescente infrator'] = ocorrencias.filter(ocorrencia => ocorrencia.qualificacao == 'Adolescente infrator');

    const semOcorrencias = Object.values(ocorrenciasDesfavor).every(lista => lista.length === 0);

    if (semOcorrencias) {
        divDados.innerText += `\nSem ocorrências em desfavor encontradas\n`;
        return;
    }

    for (const qualificacao in ocorrenciasDesfavor) {
        if (!Object.hasOwn(ocorrenciasDesfavor, qualificacao)) continue;

        const ocorrencias = ocorrenciasDesfavor[qualificacao];
        if (!ocorrencias || !ocorrencias.length) continue;

        divDados.innerText += `
        ${qualificacao}:
    `
        ocorrencias.forEach(ocorrencia => {
            divDados.innerText += ` ${ocorrencia.tipificacao} em ${ocorrencia.data}
    `
        })
    }

}

async function buscarMandadosInfoseg(cpf) {
    console.log(cpf);
    // 1. Limpa a pontuação do CPF deixando apenas os dígitos
    const cpfLimpo = typeof (cpf) == String ? cpf.replace(/\D/g, "") : cpf;

    const url = "https://infoseg.sinesp.gov.br/infoseg2/api/mandados";

    const payload = {
        registroInicial: 1,
        registroFinal: 10,
        idTipoDocumentoIdentificacao: 357,
        numeroDocumentoIdentificacao: cpfLimpo
    };

    const resposta = await fetch(url, {
        method: "POST",
        headers: {
            "accept": "application/json, text/javascript, */*; q=0.01",
            "accept-language": "pt-BR,pt;q=0.9",
            "cache-control": "no-cache",
            "content-type": "application/json",
            "pragma": "no-cache",
            "sec-fetch-dest": "empty",
            "sec-fetch-mode": "cors",
            "sec-fetch-site": "same-origin",
            "x-requested-with": "XMLHttpRequest"
        },
        referrer: `https://infoseg.sinesp.gov.br/infoseg2/?q=${encodeURIComponent(cpf)}`,
        body: JSON.stringify(payload),
        mode: "cors",
        credentials: "include"
    });

    if (!resposta.ok) {
        throw new Error(`Erro na consulta Infoseg: HTTP ${resposta.status}`);
    }

    const dados = await resposta.json();
    return dados;
}

async function verificarMandado(cpf, divDados) {
    const mandado = await buscarMandadosInfoseg(cpf);
    if (!mandado || mandado.totalRegistros == 0) return divDados.innerText += `

    *MANDADO NÃO ENCONTRADO*
    `;

    divDados.innerText += `

    *ATENÇÃO! CONDUZIR! ENVIAR IMAGENS DA CONDUÇÃO.*

    *MANDADO:*
        ${mandado.payload[0]?.numeroPeca}
    `;
}

function mostrarBAs(bas, divDados) {
    if (!bas || !bas.length) return;
    divDados.innerText += `

    *OCORRÊNCIAS GCM:*`;
    const ocorrenciasDesfavor = {}
    bas.forEach(ba => {
        ocorrenciasDesfavor[ba.condicaoFormatada] ?
            ocorrenciasDesfavor[ba.condicaoFormatada].push(`${ba.natureza.toUpperCase()} em ${ba.dataOcorrencia} (${ba.numeroBO})`) :
            ocorrenciasDesfavor[ba.condicaoFormatada] = [`${ba.natureza.toUpperCase()} em ${ba.dataOcorrencia} (${ba.numeroBO})`]
    });
    for (const qualificacao in ocorrenciasDesfavor) {
        if (!Object.hasOwn(ocorrenciasDesfavor, qualificacao)) continue;

        const ocorrencias = ocorrenciasDesfavor[qualificacao];
        if (!ocorrencias || !ocorrencias.length) continue;

        divDados.innerText += `
        ${qualificacao}:
        `
        ocorrencias.forEach(ocorrencia => {
            divDados.innerText += `${ocorrencia}
            `
        });
    }
}

async function copiarOcorrencias(botao) {
    const dadosDiv = botao.parentNode.querySelector('div.dados_consulta');
    const dados = dadosDiv.innerText;
    try {
        await navigator.clipboard.writeText(dados);
    } catch (erro) {
        console.error("Erro ao copiar:", erro);
        return;
    }
}

async function enviarWhatsApp(botao) {
    const dadosDiv = botao.parentNode.querySelector('div.dados_consulta');
    const dados = dadosDiv.innerText;
    const img = botao.parentNode.querySelector('img').getAttribute('src');
    chrome.runtime.sendMessage({ action: "enviarConsultaWhatsApp", dados: dados, img: img });
}

async function buscarDadosProprietario(cpf) {
    // 1. Limpa a pontuação do CPF deixando apenas os dígitos
    const cpfLimpo = cpf.replace(/\D/g, "");

    const url = "https://infoseg.sinesp.gov.br/infoseg2/api/pessoas";

    const payload = {
        registroInicial: 1,
        registroFinal: 10,
        tipoPesquisa: 'EXATA',
        cpf: cpfLimpo
    };

    const resposta = await fetch(url, {
        method: "POST",
        headers: {
            "accept": "application/json, text/javascript, */*; q=0.01",
            "accept-language": "pt-BR,pt;q=0.9",
            "cache-control": "no-cache",
            "content-type": "application/json",
            "pragma": "no-cache",
            "sec-fetch-dest": "empty",
            "sec-fetch-mode": "cors",
            "sec-fetch-site": "same-origin",
            "x-requested-with": "XMLHttpRequest"
        },
        referrer: `https://infoseg.sinesp.gov.br/infoseg2/?q=${encodeURIComponent(cpf)}`,
        body: JSON.stringify(payload),
        mode: "cors",
        credentials: "include"
    });

    if (!resposta.ok) {
        throw new Error(`Erro na consulta Infoseg: HTTP ${resposta.status}`);
    }

    const dados = await resposta.json();
    return dados?.payload[0] || null;
}






