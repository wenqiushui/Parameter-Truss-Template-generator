/**
 * 四层架构使用示例
 * 展示如何使用重构后的插件化四层架构系统
 */

import { PluginInitializer, defaultPluginInitializer } from '../core/PluginInitializer.js';

/**
 * 基本使用示例
 */
export class FourLayerArchitectureUsage {
  constructor() {
    this.pluginManager = null;
    this.initialized = false;
  }

  /**
   * 初始化系统
   */
  async initialize() {
    console.log('=== 初始化四层架构系统 ===');

    try {
      // 使用默认初始化器
      this.pluginManager = await defaultPluginInitializer.initializePlugins({
        autoInitialize: true,
        validateOnInit: true,
        enableCaching: true
      });

      this.initialized = true;
      console.log('✅ 系统初始化成功');

      // 显示系统状态
      await this.showSystemStatus();

    } catch (error) {
      console.error('❌ 系统初始化失败:', error);
      throw error;
    }
  }

  /**
   * 显示系统状态
   */
  async showSystemStatus() {
    const status = await defaultPluginInitializer.getSystemStatus();
    console.log('\n📊 系统状态:');
    console.log('- 初始化状态:', status.initialized ? '✅ 已初始化' : '❌ 未初始化');
    console.log('- 已注册插件数:', status.pluginManager.registeredCount);
    console.log('- 已初始化插件数:', status.pluginManager.initializedCount);
    console.log('- 支持的结构类型:', status.capabilities.supportedStructureTypes.join(', '));
    console.log('- 布局算法:', status.capabilities.layoutAlgorithms.join(', '));
  }

  /**
   * 示例1：使用配置驱动的模板验证
   */
  async example1_ConfigurableValidation() {
    console.log('\n=== 示例1：配置驱动模板验证 ===');

    const templateValidator = this.pluginManager.getPlugin('TemplateValidator');

    // 创建桁架模板
    const trussTemplate = {
      template_id: 'example_truss_001',
      metadata: {
        name: '示例桁架模板',
        description: '用于演示配置驱动验证的桁架模板',
        version: '1.0.0',
        author: 'System'
      },
      layout_config: {
        structure_type: 'truss',
        type: 'warren',
        type_strategy: 'warren',
        connection_strategy: 'standard'
      },
      layout_params: {
        span: 8000,
        height1: 1200,
        height2: 1200,
        numPanels: 16
      },
      member_configs: {
        TOP_CHORD: {
          profile_override: {
            kind: 'C',
            params: { depth: 150, width: 50, thickness: 2.5, lip_length: 20 }
          },
          material_override: 'S280',
          connection_rule_override: {
            alignment: 'center',
            start_anchor: 'WebCenter',
            end_anchor: 'WebCenter',
            rotation_deg: 0
          }
        },
        BOTTOM_CHORD: {
          profile_override: {
            kind: 'C',
            params: { depth: 150, width: 50, thickness: 2.5, lip_length: 20 }
          },
          material_override: 'S280',
          connection_rule_override: {
            alignment: 'center',
            start_anchor: 'WebCenter',
            end_anchor: 'WebCenter',
            rotation_deg: 0
          }
        },
        WEB_DIAGONAL: {
          profile_override: {
            kind: 'C',
            params: { depth: 120, width: 40, thickness: 2.0, lip_length: 15 }
          },
          material_override: 'S280',
          connection_rule_override: {
            alignment: 'center',
            start_anchor: 'WebCenter',
            end_anchor: 'WebCenter',
            rotation_deg: 0
          }
        }
      },
      validation_rules: {
        aspect_ratio_range: [4.0, 20.0],
        panel_length_range: [200, 2000],
        member_length_checks: true
      }
    };

    try {
      // 验证模板
      const validation = await templateValidator.validateTemplate(trussTemplate);
      console.log('✅ 模板验证结果:', validation.valid ? '通过' : '失败');

      if (!validation.valid) {
        console.log('❌ 验证错误:', validation.errors);
      }
      if (validation.warnings && validation.warnings.length > 0) {
        console.log('⚠️ 警告:', validation.warnings);
      }

      // 获取模板摘要
      const summary = templateValidator.getTemplateSummary(trussTemplate);
      console.log('📋 模板摘要:', summary);

    } catch (error) {
      console.error('❌ 模板验证失败:', error.message);
    }
  }

  /**
   * 示例2：使用桁架布局算法生成结构
   */
  async example2_TrussLayoutGeneration() {
    console.log('\n=== 示例2：桁架布局生成 ===');

    const trussLayout = this.pluginManager.getPlugin('TrussLayout');

    const trussParams = {
      span: 9000,
      height1: 1500,
      height2: 1500,
      numPanels: 18
    };

    try {
      // 预览布局
      console.log('🔍 预览桁架布局...');
      const preview = await trussLayout.previewTrussLayout('warren', trussParams);
      console.log('预览结果:', {
        trussType: preview.trussType,
        estimatedNodes: preview.estimatedNodes,
        estimatedMembers: preview.estimatedMembers,
        panelWidth: preview.panelWidth,
        aspectRatio: preview.aspectRatio
      });

      // 生成布局
      console.log('🏗️  生成桁架布局...');
      const layout = await trussLayout.generateTrussLayout('warren', trussParams);

      console.log('✅ 布局生成完成:');
      console.log('- 节点数量:', layout.nodes.length);
      console.log('- 杆件数量:', layout.members.length);
      console.log('- 结构类型:', layout.metadata.structureType);
      console.log('- 算法:', layout.metadata.algorithm);

      // 显示前几个节点和杆件
      console.log('\n前3个节点:');
      layout.nodes.slice(0, 3).forEach((node, index) => {
        console.log(`  节点${index + 1}: ${node.id} at (${node.position.x.toFixed(1)}, ${node.position.y.toFixed(1)})`);
      });

      console.log('\n前5个杆件:');
      layout.members.slice(0, 5).forEach((member, index) => {
        console.log(`  杆件${index + 1}: ${member.name} (${member.type}) from ${member.startNodeId} to ${member.endNodeId}`);
      });

    } catch (error) {
      console.error('❌ 桁架布局生成失败:', error.message);
    }
  }

  /**
   * 示例3：使用墙体布局算法生成带开孔的墙体
   */
  async example3_WallLayoutWithOpenings() {
    console.log('\n=== 示例3：墙体布局生成（带开孔） ===');

    const wallLayout = this.pluginManager.getPlugin('WallLayout');

    const wallParams = {
      width: 8000,
      height: 3200,
      studSpacing: 400,
      openingStudSpacing: 200
    };

    const openings = [
      { X_start: 2000, W_open: 1200, Z_bottom: 800, H_open: 1500, type: 'window' },
      { X_start: 5000, W_open: 900,  Z_bottom: 0,   H_open: 2100, type: 'door' }
    ];

    try {
      // 验证开孔参数
      console.log('🔍 验证开孔参数...');
      for (const [index, opening] of openings.entries()) {
        const validation = wallLayout.validateOpeningParams(
          opening, wallParams.width, wallParams.height
        );
        console.log(`开孔${index + 1}验证:`, validation.valid ? '✅ 通过' : '❌ 失败');
        if (!validation.valid) {
          console.log('错误:', validation.errors);
        }
      }

      // 预览墙体布局
      console.log('\n🔍 预览墙体布局...');
      const preview = await wallLayout.previewWallLayout({
        ...wallParams,
        openings
      });
      console.log('预览结果:', {
        dimensions: preview.wallDimensions,
        openings: preview.openings,
        studs: preview.studs
      });

      // 生成墙体布局
      console.log('\n🏗️  生成墙体布局...');
      const layout = await wallLayout.generateWallLayoutWithOpenings(wallParams, openings);

      console.log('✅ 布局生成完成:');
      console.log('- 节点数量:', layout.nodes.length);
      console.log('- 杆件数量:', layout.members.length);
      console.log('- 开孔数量:', openings.length);

      // 按类型统计杆件
      const memberStats = {};
      layout.members.forEach(member => {
        memberStats[member.type] = (memberStats[member.type] || 0) + 1;
      });
      console.log('\n杆件类型统计:');
      Object.entries(memberStats).forEach(([type, count]) => {
        console.log(`  ${type}: ${count}`);
      });

    } catch (error) {
      console.error('❌ 墙体布局生成失败:', error.message);
    }
  }

  /**
   * 示例4：展示系统的可扩展性
   */
  async example4_ExtensibilityDemo() {
    console.log('\n=== 示例4：系统可扩展性演示 ===');

    const templateValidator = this.pluginManager.getPlugin('TemplateValidator');
    const configProvider = this.pluginManager.getPlugin('ConfigProvider');

    try {
      // 显示支持的结构类型
      console.log('🏗️ 支持的结构类型:');
      const structureTypes = templateValidator.getSupportedStructureTypes();
      structureTypes.forEach(type => {
        console.log(`  - ${type.id} (${type.name})`);
      });

      // 显示桁架算法支持的类型
      const trussLayout = this.pluginManager.getPlugin('TrussLayout');
      console.log('\n🔧 支持的桁架类型:');
      const trussTypes = trussLayout.getSupportedTrussTypes();
      trussTypes.forEach(type => {
        console.log(`  - ${type}`);
      });

      // 显示墙体算法支持的类型
      const wallLayout = this.pluginManager.getPlugin('WallLayout');
      console.log('\n🧱 支持的墙体类型:');
      const wallTypes = wallLayout.getSupportedWallTypes();
      wallTypes.forEach(type => {
        console.log(`  - ${type}`);
      });

      // 获取配置统计
      console.log('\n⚙️ 配置统计:');
      const configStats = await configProvider.getConfigurationStats();
      console.log(`  - 杆件类型: ${configStats.memberTypeCount}`);
      console.log(`  - 连接规则: ${configStats.connectionRuleCount}`);
      console.log(`  - 类型策略: ${configStats.typeStrategyCount}`);
      console.log(`  - 连接策略: ${configStats.connectionStrategyCount}`);

      // 展示插件状态
      console.log('\n🔌 插件状态:');
      const pluginStatus = this.pluginManager.getPluginManagerStatus();
      pluginStatus.plugins.forEach(plugin => {
        const status = plugin.initialized ? '✅' : '❌';
        console.log(`  ${status} ${plugin.name} (${plugin.metadata.type})`);
      });

    } catch (error) {
      console.error('❌ 可扩展性演示失败:', error.message);
    }
  }

  /**
   * 示例5：模板实例化和参数覆盖
   */
  async example5_TemplateInstantiation() {
    console.log('\n=== 示例5：模板实例化和参数覆盖 ===');

    const templateValidator = this.pluginManager.getPlugin('TemplateValidator');

    // 基础模板
    const baseTemplate = {
      template_id: 'base_truss_template',
      metadata: {
        name: '基础桁架模板',
        version: '1.0.0'
      },
      layout_config: {
        structure_type: 'truss',
        type: 'warren'
      },
      layout_params: {
        span: 6000,
        height1: 1000,
        height2: 1000,
        numPanels: 12
      },
      member_configs: {
        TOP_CHORD: {
          profile_override: {
            kind: 'C',
            params: { depth: 120, width: 40, thickness: 2.0, lip_length: 15 }
          },
          material_override: 'S280'
        }
      },
      instantiation_params: {
        required: ['span'],
        optional: ['height1', 'numPanels', 'material_grade']
      }
    };

    try {
      // 创建实例1：小跨度桁架
      console.log('🏗️ 创建小跨度桁架实例...');
      const instance1 = templateValidator.createTemplateInstance(baseTemplate, {
        layout_params: {
          span: 4000,
          height1: 800
        }
      });
      console.log('实例1参数:', {
        span: instance1.layout_params.span,
        height1: instance1.layout_params.height1,
        numPanels: instance1.layout_params.numPanels
      });

      // 创建实例2：大跨度桁架
      console.log('\n🏗️ 创建大跨度桁架实例...');
      const instance2 = templateValidator.createTemplateInstance(baseTemplate, {
        layout_params: {
          span: 12000,
          height1: 1500,
          numPanels: 24
        },
        member_configs: {
          TOP_CHORD: {
            profile_override: {
              kind: 'C',
              params: { depth: 200, width: 60, thickness: 3.0, lip_length: 25 }
            }
          }
        }
      });
      console.log('实例2参数:', {
        span: instance2.layout_params.span,
        height1: instance2.layout_params.height1,
        numPanels: instance2.layout_params.numPanels,
        topChordDepth: instance2.member_configs.TOP_CHORD.profile_override.params.depth
      });

      // 验证实例
      console.log('\n🔍 验证实例参数...');
      const validation1 = await templateValidator.validateTemplateInstance(baseTemplate, {
        layout_params: { span: 4000 }
      });
      console.log('实例1验证:', validation1.valid ? '✅ 通过' : '❌ 失败');

      const validation2 = await templateValidator.validateTemplateInstance(baseTemplate, {
        layout_params: { span: 12000 }
      });
      console.log('实例2验证:', validation2.valid ? '✅ 通过' : '❌ 失败');

    } catch (error) {
      console.error('❌ 模板实例化失败:', error.message);
    }
  }

  /**
   * 运行所有示例
   */
  async runAllExamples() {
    if (!this.initialized) {
      await this.initialize();
    }

    console.log('\n🚀 开始运行四层架构使用示例...\n');

    try {
      await this.example1_ConfigurableValidation();
      await this.example2_TrussLayoutGeneration();
      await this.example3_WallLayoutWithOpenings();
      await this.example4_ExtensibilityDemo();
      await this.example5_TemplateInstantiation();

      console.log('\n🎉 所有示例运行完成！');

    } catch (error) {
      console.error('\n❌ 示例运行失败:', error);
    }
  }

  /**
   * 清理资源
   */
  async cleanup() {
    if (this.pluginManager && this.initialized) {
      try {
        await this.pluginManager.destroyAll();
        console.log('\n🧹 资源清理完成');
      } catch (error) {
        console.warn('⚠️ 资源清理时发生警告:', error);
      }
      this.initialized = false;
    }
  }
}

/**
 * 快速开始函数
 */
export async function quickStart() {
  const usage = new FourLayerArchitectureUsage();
  await usage.runAllExamples();
  return usage;
}

// 如果直接运行此文件，执行快速开始示例
if (import.meta.url === `file://${process.argv[1]}`) {
  quickStart().catch(console.error);
}