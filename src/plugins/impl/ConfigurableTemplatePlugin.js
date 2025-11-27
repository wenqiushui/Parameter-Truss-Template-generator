/**
 * 可配置模板插件实现
 * 基于配置驱动验证器的模板插件
 */

import { TemplatePlugin } from '../TemplatePlugin.js';
import { TemplateValidatorProvider } from '../../providers/TemplateValidatorProvider.js';

/**
 * 可配置模板插件
 */
export class ConfigurableTemplatePlugin extends TemplatePlugin {
  constructor(customSchema = null) {
    super({
      name: 'ConfigurableTemplatePlugin',
      version: '2.0.0',
      description: '基于配置驱动验证器的模板插件',
      type: 'template',
      dependencies: [],
      capabilities: [
        'config_driven_validation',
        'extensible_structure_types',
        'parameter_constraints',
        'member_configuration_validation',
        'validation_rules',
        'template_instantiation',
        'batch_validation'
      ]
    });

    this.customSchema = customSchema;
  }

  /**
   * 初始化插件
   */
  async initialize(context) {
    await super.initialize(context);

    // 创建配置驱动验证器
    this.validator = new TemplateValidatorProvider(this.customSchema);

    console.log(`ConfigurableTemplatePlugin initialized with schema: ${this.customSchema ? 'custom' : 'default'}`);
  }

  /**
   * 更新验证器schema
   */
  updateSchema(newSchema) {
    if (!this.initialized) {
      throw new Error('ConfigurableTemplatePlugin is not initialized');
    }

    this.validator.updateSchema(newSchema);
    console.log('ConfigurableTemplatePlugin schema updated');
  }

  /**
   * 获取验证器详细统计
   */
  getDetailedValidationStats() {
    if (!this.initialized) {
      throw new Error('ConfigurableTemplatePlugin is not initialized');
    }

    return {
      ...this.validator.getValidationStats(),
      customSchema: !!this.customSchema,
      pluginCapabilities: this.metadata.capabilities,
      supportedStructureTypes: this.getSupportedStructureTypes()
    };
  }

  /**
   * 创建自定义模板验证器
   */
  createCustomValidator(schema) {
    if (!this.initialized) {
      throw new Error('ConfigurableTemplatePlugin is not initialized');
    }

    return new TemplateValidatorProvider(schema);
  }

  /**
   * 验证单个结构类型
   */
  async validateStructureType(structureType, params) {
    if (!this.initialized) {
      throw new Error('ConfigurableTemplatePlugin is not initialized');
    }

    const config = this.validator.getStructureTypeConfig(structureType);
    if (!config) {
      return {
        valid: false,
        errors: [`不支持的结构类型: ${structureType}`]
      };
    }

    const errors = [];
    const constraints = config.param_constraints;

    for (const [paramName, value] of Object.entries(params)) {
      const constraint = constraints[paramName];
      if (constraint) {
        if (constraint.min !== undefined && value < constraint.min) {
          errors.push(`${paramName} 值 ${value} 小于最小值 ${constraint.min}`);
        }
        if (constraint.max !== undefined && value > constraint.max) {
          errors.push(`${paramName} 值 ${value} 大于最大值 ${constraint.max}`);
        }
        if (constraint.type === 'number' && (typeof value !== 'number' || isNaN(value))) {
          errors.push(`${paramName} 必须是数字`);
        }
        if (constraint.type === 'integer' && !Number.isInteger(value)) {
          errors.push(`${paramName} 必须是整数`);
        }
      }
    }

    return {
      valid: errors.length === 0,
      errors
    };
  }

  /**
   * 获取结构类型参数约束
   */
  getStructureTypeConstraints(structureType) {
    if (!this.initialized) {
      throw new Error('ConfigurableTemplatePlugin is not initialized');
    }

    const config = this.validator.getStructureTypeConfig(structureType);
    return config ? config.param_constraints : null;
  }

  /**
   * 获取所有支持的结构类型配置
   */
  getAllStructureTypeConfigs() {
    if (!this.initialized) {
      throw new Error('ConfigurableTemplatePlugin is not initialized');
    }

    const types = this.getSupportedStructureTypes();
    const configs = {};

    for (const typeInfo of types) {
      const config = this.validator.getStructureTypeConfig(typeInfo.id);
      if (config) {
        configs[typeInfo.id] = config;
      }
    }

    return configs;
  }
}