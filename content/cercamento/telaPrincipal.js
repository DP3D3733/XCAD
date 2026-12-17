function esperar(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
}

function aguardarElemento(fnBusca, { timeout = 5000, intervalo = 50, descricao = "Elemento" } = {}) {
    return new Promise((resolve, reject) => {
        const inicio = Date.now();
        const timer = setInterval(() => {
            const resultado = fnBusca();
            if (resultado) {
                clearInterval(timer);
                resolve(resultado);
            } else if (Date.now() - inicio > timeout) {
                clearInterval(timer);
                reject(new Error(`${descricao} não encontrado dentro de ${timeout}ms`));
            }
        }, intervalo);
    });
}

async function selecionarPrimeDropdown(textoOpcao, seletorOuElemento, timeout = 4000) {
    const host =
        typeof seletorOuElemento === "string"
            ? document.querySelector(seletorOuElemento)
            : seletorOuElemento;

    if (!host) throw new Error("Dropdown não encontrado");

    const trigger = host.querySelector(".p-dropdown-trigger") || host.querySelector(".p-dropdown");
    if (!trigger) throw new Error("Gatilho do dropdown não encontrado");

    // Garante que nenhum painel anterior esteja aberto
    await aguardarElemento(
        () => !document.querySelector(".p-dropdown-panel"),
        { timeout: 2000, descricao: "Fechamento do painel anterior" }
    ).catch(() => { });

    trigger.click();

    const item = await aguardarElemento(
        () => {
            const opcoes = Array.from(
                document.querySelectorAll("li.p-dropdown-item, [role='option']")
            );
            return opcoes.find(
                (el) => el.textContent.trim().toLowerCase() === textoOpcao.trim().toLowerCase()
            );
        },
        { timeout, descricao: `Opção "${textoOpcao}"` }
    );

    item.click();

    // Espera o painel fechar e o label refletir a escolha antes de prosseguir
    await aguardarElemento(
        () => !document.querySelector(".p-dropdown-panel"),
        { timeout: 2000, descricao: "Fechamento do painel após seleção" }
    ).catch(() => { });

    await esperar(100);
}

function ajustarTelaCercamento() {
    let processando = false;

    const esperaCarregar = setInterval(async () => {
        if (processando) return;

        const primeiroDropdown = document.querySelector("p-dropdown");
        if (!primeiroDropdown) return;

        processando = true;
        clearInterval(esperaCarregar);

        try {
            await selecionarPrimeDropdown("Facial e Pânico", primeiroDropdown);

            // Aguarda o dropdown que contém "Confirmados" existir na tela após a 1ª troca
            const dropdownConfirmados = await aguardarElemento(
                () => Array.from(document.querySelectorAll("p-dropdown"))
                    .find((drop) => drop.innerText.includes("Confirmados")),
                { timeout: 5000, descricao: "Dropdown 'Confirmados'" }
            );

            await selecionarPrimeDropdown("Não confirmados", dropdownConfirmados);

            const dropdownConfirmados2 = await aguardarElemento(
                () => Array.from(document.querySelectorAll("p-dropdown"))
                    .find((drop) => drop.innerText.includes("Confirmados")),
                { timeout: 5000, descricao: "Dropdown 'Confirmados'" }
            );

            await selecionarPrimeDropdown("Não confirmados", dropdownConfirmados2);
        } catch (err) {
            console.error("[ajustarTelaCercamento]", err);
        } finally {
            processando = false;
        }
    }, 1000);
}

ajustarTelaCercamento();