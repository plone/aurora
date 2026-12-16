import type { ConfigType } from '@plone/registry';
import installWidgets from './config/widgets';
import installControlpanels from './config/controlpanels';
import installRoutes from './config/routes';
import installSlots from './config/slots';
import installValidators from './config/validators';
import type { BlockConfigBase, FormWidgetProps } from '@plone/types';
import type { AddFormProps } from './components/AddForm/AddForm';
import type { EditFormProps } from './components/EditForm/EditForm';
import type { TranslateFormProps } from './components/TranslateForm/TranslateForm';

declare module '@plone/types' {
  export interface BlocksConfigData {
    plate: BlockConfigBase;
  }

  // The forms of the add, edit and translate routes, registered per content
  // type: `config.registerComponent({ name: 'EditForm', dependencies: [type],
  // component })`. They take the props of the default forms.
  export interface ComponentsPropsMap {
    AddForm: AddFormProps;
    EditForm: EditFormProps;
    TranslateForm: TranslateFormProps;
  }

  // The widgets registered for the CMS UI forms follow the widget contract,
  // so the type checker rejects a widget that doesn't take its props.
  export interface WidgetPropsMap {
    props: FormWidgetProps<any>;
  }
}

export default function install(config: ConfigType) {
  installWidgets(config);
  installControlpanels(config);
  installRoutes(config);
  installSlots(config);
  installValidators(config);

  return config;
}
