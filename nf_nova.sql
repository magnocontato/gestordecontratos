-- Adiciona os novos campos à tabela nota_fiscal
ALTER TABLE nota_fiscal ADD COLUMN data_pagamento DATE;
ALTER TABLE nota_fiscal ADD COLUMN valor_pago NUMERIC(15,2);
