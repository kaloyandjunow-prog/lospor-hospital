-- ЛНЧ, the personal number of a foreigner, as a third numbering space beside the record number and the ЕГН.
--
-- Adding a value only: no row is rewritten and no existing identifier changes type. A link's hash already mixes in its
-- type (hash version 2), so an ЛНЧ that happens to have the same digits as an ЕГН or a record number is a different
-- link and can never merge two patients.
ALTER TYPE "PatientIdentifierType" ADD VALUE IF NOT EXISTS 'LNCH';
