/**
 * 布局插件
 * 专门处理结构布局生成的插件
 */

import { BasePlugin } from './BasePlugin.js';
import { ILayoutAlgorithm } from '../interfaces/ILayoutAlgorithm.js';

/**
 * 布局插件接口
 */
export class ILayoutPlugin extends BasePlugin {
  /**
   * 生成布局
   * @param {Object} template - 模板对象
   * @param {Object} params - 参数
   * @returns {Promise<Object>} 布局结果
   */
  async generateLayout(template, params) {
    throw new Error('ILayoutPlugin.generateLayout() must be implemented');
  }

  /**
   * 获取支持的结构类型
   * @returns {Array} 结构类型列表
   */
  getSupportedStructureTypes() {
    throw new Error('ILayoutPlugin.getSupportedStructureTypes() must be implemented');
  }

  /**
   * 检查是否支持指定结构类型
   * @param {string} structureType - 结构类型
   * @returns {boolean} 是否支持
   */
  supportsStructureType(structureType) {
    throw new Error('ILayoutPlugin.supportsStructureType() must be implemented');
  }
}

/**
 * 通用布局插件实现
 */
export class LayoutPlugin extends ILayoutPlugin {
  constructor(metadata, algorithmClass) {
    super({
      name: 'LayoutPlugin',
      version: '1.0.0',
      description: '通用结构布局生成插件',
      type: 'layout',
      dependencies: [],
      capabilities: [
        'layout_generation',
        'structure_type_support',
        'parameter_validation',
        'layout_validation',
        'configurable_strategies'
      ],
      ...metadata
    });

    this.algorithmClass = algorithmClass;
    this.algorithm = null;
    this.configProvider = null;
    this.templateValidator = null;
  }

  /**
   * 初始化插件
   */
  async initialize(context) {
    await super.initialize(context);

    // 获取依赖的插件
    this.configProvider = context.getPlugin('ConfigProvider');
    this.templateValidator = context.getPlugin('TemplateValidator');

    if (!this.configProvider) {
      throw new Error('LayoutPlugin requires ConfigProvider plugin');
    }

    if (!this.templateValidator) {
      throw new Error('LayoutPlugin requires TemplateValidator plugin');
    }

    // 创建算法实例
    if (this.algorithmClass) {
      this.algorithm = new this.algorithmClass(this.configProvider);
      // 在创建后设置templateValidator，避免循环依赖
      if (this.templateValidator) {
        this.algorithm.setTemplateValidator(this.templateValidator);
      }
    }

    console.log(`LayoutPlugin initialized with algorithm: ${this.algorithm ? this.algorithm.constructor.name : 'None'}`);
  }

  /**
   * 生成布局
   */
  async generateLayout(template, params = {}) {
    if (!this.initialized) {
      throw new Error('LayoutPlugin is not initialized');
    }

    if (!this.algorithm) {
      throw new Error('No algorithm configured for LayoutPlugin');
    }

    return this.algorithm.generateLayout(template, params);
  }

  /**
   * 验证输入参数
   */
  async validateInputs(template, params = {}) {
    if (!this.initialized) {
      throw new Error('LayoutPlugin is not initialized');
    }

    if (!this.algorithm) {
      throw new Error('No algorithm configured for LayoutPlugin');
    }

    return this.algorithm.validateInputs(template, params);
  }

  /**
   * 获取支持的结构类型
   */
  getSupportedStructureTypes() {
    if (!this.initialized) {
      throw new Error('LayoutPlugin is not initialized');
    }

    if (!this.algorithm) {
      return [];
    }

    return this.algorithm.getSupportedStructureTypes();
  }

  /**
   * 检查是否支持指定结构类型
   */
  supportsStructureType(structureType) {
    if (!this.initialized || !this.algorithm) {
      return false;
    }

    return this.algorithm.supportsStructureType(structureType);
  }

  /**
   * 获取算法元数据
   */
  getAlgorithmMetadata() {
    if (!this.initialized || !this.algorithm) {
      return null;
    }

    return this.algorithm.getAlgorithmMetadata();
  }

  /**
   * 获取算法能力
   */
  getAlgorithmCapabilities() {
    const metadata = this.getAlgorithmMetadata();
    return metadata ? metadata.capabilities : [];
  }

  /**
   * 批量生成布局
   */
  async generateLayouts(templatesAndParams) {
    if (!this.initialized) {
      throw new Error('LayoutPlugin is not initialized');
    }

    const results = [];
    for (const { template, params } of templatesAndParams) {
      try {
        const layout = await this.generateLayout(template, params);
        results.push({
          templateId: template.template_id || 'unknown',
          success: true,
          layout
        });
      } catch (error) {
        results.push({
          templateId: template.template_id || 'unknown',
          success: false,
          error: error.message
        });
      }
    }
    return results;
  }

  /**
   * 预览布局（不执行完整生成）
   */
  async previewLayout(template, params = {}) {
    if (!this.initialized) {
      throw new Error('LayoutPlugin is not initialized');
    }

    // 验证输入
    const validation = await this.validateInputs(template, params);
    if (!validation.valid) {
      return {
        previewable: false,
        errors: validation.errors
      };
    }

    // 提取关键信息用于预览
    const layoutParams = template.layout_params || {};
    const instanceParams = params.layout_params || {};
    const finalParams = { ...layoutParams, ...instanceParams };

    return {
      previewable: true,
      structureType: template.layout_config?.structure_type || 'unknown',
      type: template.layout_config?.type || 'unknown',
      estimatedNodes: this.estimateNodeCount(finalParams),
      estimatedMembers: this.estimateMemberCount(finalParams),
      layoutParams: finalParams
    };
  }

  /**
   * 估算节点数量
   */
  estimateNodeCount(params) {
    const structureType = params.structureType || 'unknown';

    switch (structureType) {
      case 'truss':
        return (params.numPanels || 12) * 2 + 2; // 上弦节点 + 下弦节点
      case 'wall':
        return 4 + (params.openings?.length || 0) * 4; // 基础节点 + 开孔节点
      default:
        return 0;
    }
  }

  /**
   * 估算杆件数量
   */
  estimateMemberCount(params) {
    const structureType = params.structureType || 'unknown';

    switch (structureType) {
      case 'truss':
        return (params.numPanels || 12) * 3; // 上弦 + 下弦 + 腹杆
      case 'wall':
        return Math.ceil((params.width || 6000) / (params.studSpacing || 406)) + 2 + (params.openings?.length || 0) * 3;
      default:
        return 0;
    }
  }

  /**
   * 获取插件状态
   */
  getStatus() {
    const baseStatus = super.getStatus();
    return {
      ...baseStatus,
      algorithmType: this.algorithm ? this.algorithm.constructor.name : null,
      supportedStructureTypes: this.initialized ? this.getSupportedStructureTypes() : [],
      algorithmCapabilities: this.initialized ? this.getAlgorithmCapabilities() : []
    };
  }

  /**
   * 销毁插件
   */
  async destroy() {
    this.algorithm = null;
    this.configProvider = null;
    this.templateValidator = null;
    await super.destroy();
  }
}