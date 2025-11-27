/**
 * 桁架布局插件实现
 * 专门处理桁架结构布局生成的插件
 */

import { LayoutPlugin } from '../LayoutPlugin.js';
import { TrussLayoutAlgorithm } from '../../algorithms/TrussLayoutAlgorithm.js';

/**
 * 桁架布局插件
 */
export class TrussLayoutPlugin extends LayoutPlugin {
  constructor() {
    super({
      name: 'TrussLayoutPlugin',
      version: '2.0.0',
      description: '桁架结构布局生成插件',
      type: 'layout',
      dependencies: ['ConfigProvider', 'TemplateValidator'],
      capabilities: [
        'truss_layout_generation',
        'multiple_truss_types',
        'configurable_strategies',
        'parameter_validation',
        'layout_validation',
        'batch_generation',
        'layout_preview'
      ]
    }, TrussLayoutAlgorithm);
  }

  /**
   * 初始化插件
   */
  async initialize(context) {
    await super.initialize(context);

    console.log('TrussLayoutPlugin initialized with algorithm:', this.algorithm.constructor.name);
  }

  /**
   * 获取支持的桁架类型
   */
  getSupportedTrussTypes() {
    if (!this.initialized) {
      throw new Error('TrussLayoutPlugin is not initialized');
    }

    return this.algorithm.getSupportedTrussTypes();
  }

  /**
   * 生成特定类型桁架布局
   */
  async generateTrussLayout(trussType, params, memberConfigs = null) {
    if (!this.initialized) {
      throw new Error('TrussLayoutPlugin is not initialized');
    }

    // 创建桁架模板
    const template = {
      template_id: this.generateTemplateId('truss', trussType),
      metadata: {
        name: `${trussType}桁架`,
        description: `自动生成的${trussType}桁架模板`,
        version: '1.0.0'
      },
      layout_config: {
        structure_type: 'truss',
        type: trussType
      },
      layout_params: params,
      member_configs: memberConfigs || {}
    };

    return this.generateLayout(template);
  }

  /**
   * 验证桁架参数
   */
  async validateTrussParams(trussType, params) {
    if (!this.initialized) {
      throw new Error('TrussLayoutPlugin is not initialized');
    }

    return this.algorithm.validateTrussParams({
      ...params,
      type: trussType
    });
  }

  /**
   * 批量生成桁架布局
   */
  async generateTrussLayouts(trussConfigs) {
    if (!this.initialized) {
      throw new Error('TrussLayoutPlugin is not initialized');
    }

    const templatesAndParams = trussConfigs.map(config => ({
      template: {
        template_id: this.generateTemplateId('truss', config.type),
        metadata: {
          name: `${config.type}桁架`,
          description: `自动生成的${config.type}桁架模板`,
          version: '1.0.0'
        },
        layout_config: {
          structure_type: 'truss',
          type: config.type
        },
        layout_params: config.params,
        member_configs: config.memberConfigs || {}
      },
      params: {}
    }));

    return this.generateLayouts(templatesAndParams);
  }

  /**
   * 预览桁架布局
   */
  async previewTrussLayout(trussType, params) {
    if (!this.initialized) {
      throw new Error('TrussLayoutPlugin is not initialized');
    }

    const template = {
      layout_config: {
        structure_type: 'truss',
        type: trussType
      },
      layout_params: params
    };

    const preview = await this.previewLayout(template);

    // 添加桁架特定信息
    return {
      ...preview,
      trussType,
      estimatedChordMembers: Math.ceil((params.numPanels || 12) * 2),
      estimatedWebMembers: Math.ceil(params.numPanels || 12),
      panelWidth: (params.span || 7000) / (params.numPanels || 12),
      aspectRatio: (params.span || 7000) / (params.height1 || 1000)
    };
  }

  /**
   * 获取桁架布局估算
   */
  getTrussLayoutEstimate(trussType, params) {
    const span = params.span || 7000;
    const height1 = params.height1 || 1000;
    const height2 = params.height2 || height1;
    const numPanels = params.numPanels || 12;

    return {
      trussType,
      dimensions: {
        span,
        height1,
        height2,
        avgHeight: (height1 + height2) / 2,
        numPanels,
        panelWidth: span / numPanels
      },
      geometry: {
        topChordLength: this.calculateTopChordLength(trussType, span, height1, height2, numPanels),
        bottomChordLength: span,
        estimatedWebLength: this.estimateWebLength(trussType, span, height1, height2, numPanels)
      },
      counts: {
        nodes: this.estimateNodeCount({ structureType: 'truss', ...params, type: trussType }),
        members: this.estimateMemberCount({ structureType: 'truss', ...params, type: trussType }),
        topChordMembers: numPanels,
        bottomChordMembers: numPanels,
        webMembers: this.estimateWebMemberCount(trussType, numPanels)
      }
    };
  }

  /**
   * 计算上弦杆长度
   */
  calculateTopChordLength(trussType, span, height1, height2, numPanels) {
    switch (trussType) {
      case 'pitched': {
        const heightDiff = Math.abs(height2 - height1);
        const slopedLength = Math.sqrt(Math.pow(span, 2) + Math.pow(heightDiff, 2));
        return slopedLength;
      }
      case 'flat':
        return span;
      case 'warren':
      case 'pratt':
      default:
        return span;
    }
  }

  /**
   * 估算腹杆长度
   */
  estimateWebLength(trussType, span, height1, height2, numPanels) {
    const panelWidth = span / numPanels;
    const avgHeight = (height1 + height2) / 2;

    switch (trussType) {
      case 'warren': {
        // Warren桁架腹杆为对角线
        return numPanels * Math.sqrt(Math.pow(panelWidth, 2) + Math.pow(avgHeight, 2));
      }
      case 'pratt': {
        // Pratt桁架有垂直杆和对角杆
        return (numPanels / 2) * avgHeight + (numPanels / 2) * Math.sqrt(Math.pow(panelWidth, 2) + Math.pow(avgHeight, 2));
      }
      default:
        return numPanels * avgHeight;
    }
  }

  /**
   * 估算腹杆数量
   */
  estimateWebMemberCount(trussType, numPanels) {
    switch (trussType) {
      case 'warren':
        return Math.floor(numPanels);
      case 'pratt':
        return Math.floor(numPanels / 2) + Math.floor(numPanels / 2); // 对角杆 + 垂直杆
      default:
        return Math.floor(numPanels);
    }
  }

  /**
   * 生成模板ID
   */
  generateTemplateId(structureType, algorithmType) {
    const timestamp = Date.now();
    const random = Math.random().toString(36).substring(2, 8);
    return `${structureType}_${algorithmType}_${timestamp}_${random}`;
  }

  /**
   * 获取插件详细状态
   */
  getDetailedStatus() {
    const baseStatus = this.getStatus();

    return {
      ...baseStatus,
      supportedTrussTypes: this.initialized ? this.getSupportedTrussTypes() : [],
      algorithmCapabilities: this.initialized ? this.getAlgorithmCapabilities() : []
    };
  }
}