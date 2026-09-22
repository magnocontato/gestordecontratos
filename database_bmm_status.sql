
-- Adição do campo status na tabela de BMMs
ALTER TABLE public.bmms 
ADD COLUMN status VARCHAR(20) DEFAULT 'EM ABERTO' CHECK (status IN ('EM ABERTO', 'EM FATURAMENTO', 'NF ENVIADA', 'NF PAGA'));
