export interface Parameter {
  name: string;
  type: 'string' | 'number' | 'boolean' | 'date';
  defaultValue?: string;
}

export interface QueryCell {
  id: string;
  type: 'query';
  label: string;
  stepId: string;
  dbType: 'mssql' | 'mongodb';
  connectionName: string;
  // mssql
  sql?: string;
  // mongodb
  collection?: string;
  operation?: 'find' | 'updateMany' | 'deleteMany';
  dbName?: string;
  filter?: string;   // JSON string
  update?: string;   // JSON string
}

export interface FormCell {
  id: string;
  type: 'form';
  label: string;
  stepId: string;
  fields: { name: string; label: string; type: string }[];
}

export type Cell = QueryCell | FormCell;

export interface Template {
  id: string;
  name: string;
  description: string;
  tags: string[];
  parameters: Parameter[];
  cells: Cell[];
  createdAt: string;
  updatedAt: string;
}

export interface Connection {
  name: string;
  type: 'mssql' | 'mongodb';
}
