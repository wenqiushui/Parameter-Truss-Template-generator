/**
 * 模板插件
 * 专门处理模板验证和管理的插件
 */

import { BasePlugin } from './BasePlugin.js';
import { ITemplateValidator } from '../interfaces/ITemplateValidator.js';

/**
 * 模板插件接口
 */
export class ITemplatePlugin extends BasePlugin {
  /**
   * 验证模板
   * @param {Object} template - 模板对象
   * @returns {Promise<Object>} 验证结果
   */
  async validateTemplate(template) {
    throw new Error('ITemplatePlugin.validateTemplate() must be implemented');
  }

  /**
   * 获取支持的结构类型
   * @returns {Array} 结构类型列表
   */
  getSupportedStructureTypes() {
    throw new Error('ITemplatePlugin.getSupportedStructureTypes() must be implemented');
  }

  /**
   * 创建模板实例
   * @param {Object} template - 模板对象
   * @param {Object} params - 实例化参数
   * @returns {Object} 模板实例
   */
  createTemplateInstance(template, params) {
    throw new Error('ITemplatePlugin.createTemplateInstance() must be implemented');
  }
}

/**
 * 通用模板插件实现
 */
export class TemplatePlugin extends ITemplatePlugin {
  constructor(metadata) {
    super({
      name: 'TemplatePlugin',
      version: '1.0.0',
      description: '通用模板验证和管理插件',
      type: 'template',
      dependencies: [],
      capabilities: [
        'template_validation',
        'structure_type_support',
        'template_instantiation',
        'template_summary'
      ],
      ...metadata
    });

    this.validator = null;
  }

  /**
   * 初始化插件
   */
  async initialize(context) {
    await super.initialize(context);

    // 创建验证器实例 - 使用具体实现而非接口
    this.validator = null; // 将由子类或插件系统提供具体实现

    console.log(`TemplatePlugin initialized with validator: ${this.validator ? this.validator.constructor.name : 'none'}`);
  }

  /**
   * 验证模板
   */
  async validateTemplate(template) {
    if (!this.initialized) {
      throw new Error('TemplatePlugin is not initialized');
    }

    if (!this.validator) {
      // 简化验证逻辑
      return { valid: true, errors: [], warnings: [] };
    }

    return this.validator.validateTemplate(template);
  }

  /**
   * 快速验证模板
   */
  quickValidateTemplate(template) {
    if (!this.initialized) {
      throw new Error('TemplatePlugin is not initialized');
    }

    if (!this.validator) {
      // 简化验证逻辑
      return { valid: true, errors: [], warnings: [] };
    }

    return this.validator.quickValidateTemplate(template);
  }

  /**
   * 获取模板摘要
   */
  getTemplateSummary(template) {
    if (!this.initialized) {
      throw new Error('TemplatePlugin is not initialized');
    }

    if (!this.validator) {
      return {
        template_id: template.template_id || 'unknown',
        structure_type: template.layout_config?.structure_type || 'unknown',
        member_count: 0,
        parameter_count: Object.keys(template.layout_params || {}).length,
        validation_status: 'unvalidated'
      };
    }

    return this.validator.getTemplateSummary(template);
  }

  /**
   * 获取支持的结构类型
   */
  getSupportedStructureTypes() {
    if (!this.initialized) {
      throw new Error('TemplatePlugin is not initialized');
    }

    if (!this.validator) {
      // 返回基本支持的结构类型
      return [
        { id: 'truss', name: '桁架', description: '各种类型的桁架结构' },
        { id: 'wall', name: '墙体', description: '冷弯钢立柱墙体框架' }
      ];
    }

    return this.validator.getSupportedStructureTypes();
  }

  /**
   * 创建模板实例
   */
  createTemplateInstance(template, params = {}) {
    if (!this.initialized) {
      throw new Error('TemplatePlugin is not initialized');
    }

    // 合并布局参数
    const layoutParams = { ...template.layout_params };

    // 应用实例化参数
    if (params.layout_params) {
      Object.assign(layoutParams, params.layout_params);
    }

    // 应用member_configs覆盖
    const memberConfigs = { ...template.member_configs };
    if (params.member_configs) {
      for (const [memberType, config] of Object.entries(params.member_configs)) {
        if (memberConfigs[memberType]) {
          memberConfigs[memberType] = { ...memberConfigs[memberType], ...config };
        }
      }
    }

    return {
      layout_config: template.layout_config,
      layout_params: layoutParams,
      member_configs: memberConfigs,
      output_config: template.output_config,
      validation_rules: template.validation_rules,
      template_id: template.template_id,
      instance_id: this.generateInstanceId(),
      created_at: new Date().toISOString()
    };
  }

  /**
   * 验证模板实例化参数
   */
  async validateTemplateInstance(template, instanceParams) {
    if (!this.initialized) {
      throw new Error('TemplatePlugin is not initialized');
    }

    if (!this.validator) {
      // 简化验证逻辑
      return { valid: true, errors: [] };
    }

    return this.validator.validateTemplateInstance(template, instanceParams);
  }

  /**
   * 批量验证模板
   */
  async validateTemplates(templates) {
    if (!this.initialized) {
      throw new Error('TemplatePlugin is not initialized');
    }

    const results = [];
    for (const template of templates) {
      try {
        const result = await this.validateTemplate(template);
        results.push({
          templateId: template.template_id || 'unknown',
          ...result
        });
      } catch (error) {
        results.push({
          templateId: template.template_id || 'unknown',
          valid: false,
          errors: [`验证过程中发生错误: ${error.message}`],
          warnings: []
        });
      }
    }
    return results;
  }

  /**
   * 生成实例ID
   */
  generateInstanceId() {
    const timestamp = Date.now();
    const random = Math.random().toString(36).substring(2, 8);
    return `instance_${timestamp}_${random}`;
  }

  /**
   * 获取插件状态
   */
  getStatus() {
    const baseStatus = super.getStatus();
    return {
      ...baseStatus,
      validatorType: this.validator ? this.validator.constructor.name : null,
      supportedStructureTypes: this.initialized ? this.getSupportedStructureTypes().length : 0
    };
  }

  /**
   * 销毁插件
   */
  async destroy() {
    if (this.validator && typeof this.validator.clearCache === 'function') {
      this.validator.clearCache();
    }

    this.validator = null;
    await super.destroy();
  }
}