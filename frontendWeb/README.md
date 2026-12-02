# Liderteam Holidays

Protótipo React do portal de férias. Usa dados fictícios e guarda as alterações no browser.

## Arrancar

```bash
npm install
npm run dev
```

Abre o endereço indicado pelo Vite. Podes verificar o código com `npm run build` e `npm run lint`.

## Demonstrar os três perfis

Com os dados iniciais, a Ana Martins e o João Costa estão atribuídos ao Rui Lopes. A Inês Silva está atribuída à Marta Sousa. Se já experimentaste o protótipo, podes ver os responsáveis atuais em **Gestão da equipa**.

1. Em **Colaborador**, cria um pedido para 21–22 de dezembro de 2026. A pré-visualização deve mostrar 2 dias úteis e 10 dias disponíveis após aprovação, a partir do saldo inicial disponível de 12 dias.
2. Em **Responsável**, abre **Aprovações**, escolhe esse pedido e confirma o saldo antes de o aprovar. Para experimentar uma recusa, usa outro pedido e indica o motivo.
3. Volta a **Colaborador** e confirma o pedido aprovado no **Calendário**, o saldo atualizado e a decisão nas **Notificações**. Numa recusa, confirma também o motivo no **Histórico**.
4. Ainda no **Calendário**, alterna os perfis. O colaborador vê os seus dias, o responsável vê os colaboradores do Rui e o administrador vê também os dias da Inês.

Para experimentar os limites do formulário, tenta repetir o período de um pedido ativo, selecionar apenas 25 de dezembro ou escolher datas que atravessem a mudança de ano.
