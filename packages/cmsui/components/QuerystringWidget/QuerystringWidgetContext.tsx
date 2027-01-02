import {
  createContext,
  useContext,
  useState,
  useCallback,
  useMemo,
} from 'react';
import type { BackendIndex } from '../../routes/queryStringOptions';
import { useQuerystringIndexes } from './useQuerystringIndexes';

/**
 * Represents a single query criterion
 * i = field index name (e.g., "Creator", "Title", "path")
 * o = operator (e.g., "is", "has", "before")
 * v = value
 */
export interface QueryCriterion {
  i: string;
  o: string;
  v: any;
}

/**
 * The complete querystring widget value structure
 */
export interface QuerystringValue {
  query?: QueryCriterion[];
  depth?: number;
  sort_on?: string;
  sort_order?: 'ascending' | 'descending';
  limit?: number;
  offset?: number;
  b_size?: number;
}

/**
 * Metadata about available fields and their operators
 */
export interface FieldMetadata {
  name: string;
  title: string;
  /**
   * The operators, with the widget Plone gives each one, such as
   * `MultipleSelectionWidget` for "Matches any of".
   */
  operators: Array<{ value: string; label: string; widget?: string | null }>;
  valueType?: 'text' | 'date' | 'number' | 'select';
  valueOptions?: Array<{ value: string; label: string }>;
}

/** An index the results can be sorted on. */
export interface SortField {
  value: string;
  label: string;
  /** Whether it sorts by date, so its order reads "Newest first". */
  isDate?: boolean;
}

const isDateIndex = (index: BackendIndex) =>
  Boolean(
    Object.values(index.operators ?? {})[0]?.widget?.includes('Date') ||
    index.title.toLowerCase().includes('date'),
  );

export function transformSortableIndexes(
  backendIndexes: Record<string, BackendIndex>,
): SortField[] {
  return Object.entries(backendIndexes)
    .filter(([, index]) => index.sortable)
    .map(([name, index]) => ({
      value: name,
      label: index.title,
      isDate: isDateIndex(index),
    }))
    .sort((a, b) => a.label.localeCompare(b.label));
}

export function transformBackendIndexes(
  backendIndexes: Record<string, BackendIndex>,
): FieldMetadata[] {
  return Object.entries(backendIndexes)
    .filter(([_, index]) => index.enabled)
    .map(([name, index]) => {
      // Detect value type from operator widget and field title
      const firstOperatorWidget = Object.values(index.operators)[0]?.widget;
      let valueType: 'text' | 'date' | 'number' | 'select' = 'text';

      if (
        firstOperatorWidget?.includes('Date') ||
        index.title.toLowerCase().includes('date')
      ) {
        valueType = 'date';
      } else if (
        firstOperatorWidget?.includes('Number') ||
        firstOperatorWidget?.includes('Int')
      ) {
        valueType = 'number';
      } else if (firstOperatorWidget?.includes('Selection')) {
        valueType = 'select';
      }

      // Extract select options from values or vocabulary
      let valueOptions: Array<{ value: string; label: string }> | undefined;
      if (index.values && Object.keys(index.values).length > 0) {
        valueOptions = Object.entries(index.values).map(([key, val]) => ({
          value: key,
          label: val.title,
        }));
      }

      return {
        name,
        title: index.title,
        operators: Object.entries(index.operators).map(([key, op]) => ({
          value: key,
          label: op.title,
          widget: op.widget,
        })),
        valueType,
        valueOptions,
      };
    });
}

interface QuerystringContextType {
  availableFields: FieldMetadata[];
  availableSortFields: SortField[];
  value: QuerystringValue;
  setValue: (value: QuerystringValue) => void;
  addCriterion: () => void;
  removeCriterion: (index: number) => void;
  updateCriterion: (index: number, criterion: QueryCriterion) => void;
}

const QuerystringContext = createContext<QuerystringContextType | undefined>(
  undefined,
);

export interface QuerystringProviderProps {
  initialValue?: QuerystringValue;
  availableFields?: FieldMetadata[];
  availableSortFields?: SortField[];
  backendIndexes?: Record<string, BackendIndex>;
  children: React.ReactNode;
}

export function QuerystringProvider({
  initialValue = {},
  availableFields,
  availableSortFields: availableSortFieldsProp,
  backendIndexes,
  children,
}: QuerystringProviderProps) {
  const fetched = useQuerystringIndexes();

  // The indexes given, the ones of the site, or none until they're loaded
  const indexes =
    backendIndexes || (fetched.loaded ? fetched.indexes : undefined);

  const fields = useMemo(
    () => availableFields || (indexes ? transformBackendIndexes(indexes) : []),
    [availableFields, indexes],
  );

  const availableSortFields = useMemo(() => {
    if (availableSortFieldsProp && availableSortFieldsProp.length > 0) {
      return availableSortFieldsProp;
    }
    return indexes ? transformSortableIndexes(indexes) : [];
  }, [availableSortFieldsProp, indexes]);

  const [value, setValue] = useState<QuerystringValue>(initialValue);

  const addCriterion = useCallback(() => {
    setValue((prev) => ({
      ...prev,
      query: [
        ...(prev.query ?? []),
        {
          i: fields[0]?.name ?? '',
          o: fields[0]?.operators?.[0]?.value ?? '',
          v: '',
        },
      ],
    }));
  }, [fields]);

  const removeCriterion = useCallback((index: number) => {
    setValue((prev) => ({
      ...prev,
      query: prev.query?.filter((_, i) => i !== index),
    }));
  }, []);

  const updateCriterion = useCallback(
    (index: number, criterion: QueryCriterion) => {
      setValue((prev) => {
        const newQuery = [...(prev.query ?? [])];
        newQuery[index] = criterion;
        return {
          ...prev,
          query: newQuery,
        };
      });
    },
    [],
  );

  const contextValue = useMemo(
    () => ({
      availableFields: fields,
      availableSortFields,
      value,
      setValue,
      addCriterion,
      removeCriterion,
      updateCriterion,
    }),
    [
      value,
      fields,
      availableSortFields,
      addCriterion,
      removeCriterion,
      updateCriterion,
    ],
  );

  return (
    <QuerystringContext.Provider value={contextValue}>
      {children}
    </QuerystringContext.Provider>
  );
}

export function useQuerystringContext(): QuerystringContextType {
  const context = useContext(QuerystringContext);
  if (!context) {
    throw new Error(
      'useQuerystringContext must be used within QuerystringProvider',
    );
  }
  return context;
}
